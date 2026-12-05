import places from './places.mjs';
import {renderPage} from './site.mjs';

const usaPlaceId = '1';
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stateCodes = new Set(places.map(row => row[1].toLowerCase()));
const fruitNames = ['pawpaw','apple','pear','peach','plum','cherry','blueberry','blackberry','raspberry','strawberry','grape','muscadine','persimmon','fig','pomegranate','mulberry','elderberry','serviceberry','cranberry','gooseberry','currant','apricot','nectarine','mango','papaya','banana','avocado','orange','lemon','lime','guava','passionfruit','watermelon','pineapple','kiwifruit','loquat','quince','juneberry','salmonberry','huckleberry','paw paw'];

function distance(a, b) {
  let previous = Array.from({length:b.length+1}, (_, i) => i);
  for (let i=1; i<=a.length; i++) {
    const next = [i];
    for (let j=1; j<=b.length; j++) {
      next[j] = Math.min(next[j-1]+1, previous[j]+1, previous[j-1]+Number(a[i-1]!==b[j-1]));
    }
    previous = next;
  }
  return previous[b.length];
}

const placeNames = places.map(([name, state]) => {
  const bare = name === 'Urban Honolulu CDP' ? 'Honolulu' : name.replace(/\s+(city|town|village|CDP|borough|municipality)$/i, '');
  return {key: normalize(bare), name: bare, state};
});

function coordinates(params) {
  const parse = key => {
    const value = params.get(key)?.trim();
    return value ? Number(value) : NaN;
  };
  const lat = parse('lat');
  const lon = parse('lon');
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? {lat, lon} : null;
}

async function requestJson(url, options) {
  const response = await fetch(url, {...options, signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error('Upstream request failed');
  return response.json();
}

function findPlaces(params) {
  const input = normalize((params.get('q') ?? '').slice(0, 90));
  const words = input.split(' ');
  const last = words.at(-1);
  const abbreviation = words.length > 1 && stateCodes.has(last) ? words.pop() : '';
  const term = words.join(' ');
  if (term.length < 2) return [];
  const exact = [];
  const partial = [];
  const close = [];
  const labelFor = i => {
    const {name,state} = placeNames[i];
    return {label:name+', '+state,lat:places[i][2],lon:places[i][3]};
  };
  for (let i=0; i<placeNames.length; i++) {
    const {key,state} = placeNames[i];
    if (abbreviation && state.toLowerCase() !== abbreviation) continue;
    if (key === term) exact.push(labelFor(i));
    else if (partial.length < 12 && key.startsWith(term)) partial.push(labelFor(i));
  }
  if (exact.length || partial.length || term.length < 4) return [...exact,...partial].slice(0,12);
  for (let i=0; i<placeNames.length; i++) {
    const {key,state} = placeNames[i];
    if (abbreviation && state.toLowerCase() !== abbreviation) continue;
    if (Math.abs(key.length-term.length)>2 || (!abbreviation && key[0]!==term[0] && key[1]!==term[1])) continue;
    const edits = distance(term,key);
    if (edits <= (term.length<=5?1:2)) close.push({i,edits});
  }
  return close.sort((a,b)=>a.edits-b.edits).slice(0,12).map(item=>labelFor(item.i));
}

async function taxa(params) {
  const name = (params.get('q') ?? '').trim().slice(0,90);
  if (name.length < 2) return [];
  const term = normalize(name);
  if (term.length < 2) return [];
  const near = fruitNames
    .filter(fruit=>term.length>=4 && Math.abs(fruit.length-term.length)<=2 && fruit!==term)
    .map(fruit=>({fruit, edits:distance(term,fruit)}))
    .filter(item=>item.edits <= (term.length<=5?1:2)).sort((a,b)=>a.edits-b.edits)[0];
  async function lookup(q) {
    const query = new URLSearchParams({q, is_active:'true', iconic_taxa:'Plantae', preferred_place_id:'1', per_page:'12'});
    const data = await requestJson('https://api.inaturalist.org/v1/taxa/autocomplete?'+query);
    return data.results.filter(row=>row.iconic_taxon_name==='Plantae' && row.rank_level<=20)
      .map(row=>({id:row.id,name:row.name,common:row.preferred_common_name}));
  }
  const results = await lookup(name);
  if (results.length || !near) return results.slice(0,8);
  return (await lookup(near.fruit)).slice(0,8);
}

async function search(params) {
  const point = coordinates(params);
  const species = (params.get('species') ?? '').trim();
  const miles = Number(params.get('miles'));
  if (!point || !species || species.length > 90 || !Number.isFinite(miles) || miles < 1 || miles > 100) {
    return Response.json({error:'Choose a location, plant, and radius from 1 to 100 miles.'}, {status:400});
  }
  const query = new URLSearchParams({
    taxon_name: species, lat: point.lat, lng: point.lon, radius: miles * 1.609344,
    place_id: usaPlaceId, photos: 'true', per_page: '40',
    order_by: 'observed_on', order: 'desc', iconic_taxa: 'Plantae', license: 'cc0,cc-by',
  });
  const selectedTaxon = params.get('taxon_id') ?? '';
  if (/^\d{1,12}$/.test(selectedTaxon)) {
    query.delete('taxon_name');
    query.set('taxon_id',selectedTaxon);
  }
  if (params.get('cultivated') !== 'true') query.set('captive','false');
  const data = await requestJson('https://api.inaturalist.org/v1/observations?' + query);
  const obscured = privacy => privacy && privacy !== 'open';
  const rows = data.results.filter(row => {
    const point = row.geojson?.coordinates;
    return !row.obscured && !obscured(row.geoprivacy) && !obscured(row.taxon_geoprivacy)
      && point?.length === 2 && point.every(Number.isFinite);
  }).slice(0, 20);
  return Response.json(rows.map(row => ({
    id: row.id, name: row.taxon?.name ?? species, lon: row.geojson.coordinates[0],
    lat: row.geojson.coordinates[1], acc: row.positional_accuracy ?? null,
    grade: row.quality_grade, date: row.observed_on, user: row.user?.login,
    license: row.license_code, cultivated: row.captive,
  })));
}

async function soil(params) {
  const point = coordinates(params);
  if (!point) return Response.json({error:'Invalid location.'}, {status:400});
  const {lat, lon} = point;
  const query = `SELECT TOP 1 c.compname,c.drainagecl,h.ph1to1h2o_r
    FROM SDA_Get_Mukey_from_intersection_with_WktWgs84('POINT(${lon} ${lat})') p
    JOIN component c ON c.mukey=p.mukey
    LEFT JOIN chorizon h ON h.cokey=c.cokey AND h.hzdept_r<=10 AND h.hzdepb_r>10
    ORDER BY c.comppct_r DESC,c.cokey,h.chkey`;
  const data = await requestJson('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest', {
    method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({query,format:'JSON'}),
  });
  if (data.error || data.ERROR) throw new Error('Soil query failed');
  return Response.json(data.Table?.[0] ?? null);
}

const pages = new Set(['/', '/about', '/mission', '/contact', '/support']);
export default {
  async fetch(request, env = {}) {
    const {pathname, searchParams} = new URL(request.url);
    try {
      if (pages.has(pathname)) return new Response(renderPage(pathname, env), {headers:{'content-type':'text/html; charset=utf-8'}});
      if (pathname === '/api/places') return Response.json(findPlaces(searchParams));
      if (pathname === '/api/taxa') return Response.json(await taxa(searchParams));
      if (pathname === '/api/search') return await search(searchParams);
      if (pathname === '/api/soil') return await soil(searchParams);
      return new Response('Page not found', {status:404});
    } catch {
      return Response.json({error:'The data provider is temporarily unavailable. Try again shortly.'}, {status:502});
    }
  },
};
