'use strict';
const $ = id => document.getElementById(id);
const fixedPlaces = new Map([
  ['belmont, north carolina', [35.243, -81.038]], ['boone, north carolina', [36.217, -81.675]],
  ['clemson, south carolina', [34.683, -82.837]]
]);
const species = new Map(Object.entries({
  pawpaw:'Asimina triloba', 'american persimmon':'Diospyros virginiana',
  'american plum':'Prunus americana', maypop:'Passiflora incarnata'
}));
const map = L.map('map',{scrollWheelZoom:false}).setView([35.243,-81.038],10);
const pins = L.layerGroup().addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).on('tileerror',()=>{$('mapStatus').textContent='Map tiles unavailable. You can still use the sightings list.'}).addTo(map);

let version=0, locationVersion=0, detailVersion=0, devicePoint;
const api='https://api.inaturalist.org/v1/';
async function json(url, options={}) {
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error('Provider unavailable');
  return response.json();
}
function action(label,callback){
  const button=document.createElement('button');
  button.textContent=label;
  button.onclick=callback;
  $('actions').append(button);
}
async function places(text){
  const known=fixedPlaces.get(text.toLowerCase());
  if(known) return [{label:text,point:known}];
  if(text==='Current location' && devicePoint) return [{label:text,point:devicePoint}];
  if(/^\d{5}$/.test(text)){
    const response=await fetch('https://api.zippopotam.us/us/'+text,{signal:AbortSignal.timeout(15000)});
    if(response.status===404) return [];
    if(!response.ok) throw Error('ZIP lookup failed');
    return (await response.json()).places.map(p=>({label:p['place name']+', '+p.state,point:[+p.latitude,+p.longitude]}));
  }
  const [city,state]=text.split(',').map(s=>s.trim());
  const data=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:city,count:30,countryCode:'US',language:'en'}));
  const choices=(data.results||[]).filter(p=>p.country_code==='US');
  const states='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|');
  const region=states.find(s=>s.slice(0,2)===state?.toUpperCase())?.slice(3)||state;
  return choices.filter(p=>!region||p.admin1?.toLowerCase()===region.toLowerCase()).map(p=>({label:[p.name,p.admin1].filter(Boolean).join(', '),point:[p.latitude,p.longitude]}));
}
function miles(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((b[0]-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;
  return 7917.6*Math.asin(Math.sqrt(Math.min(1,h)));
}
function invalidate(){
  version++;
  $('detail').close();
  pins.clearLayers();
  $('rows').replaceChildren();
  $('actions').replaceChildren();
  $('status').textContent='Ready to search with these settings.';
}
$('search').oninput=event=>{
  if(event.target===$('town')){locationVersion++;$('geoStatus').textContent='';}
  invalidate();
};
$('locate').onclick=()=>{
  const id=++locationVersion;
  const fail=()=>{if(id===locationVersion) $('geoStatus').textContent='Location unavailable. Enter a town or ZIP.'};
  if(!navigator.geolocation) return fail();
  $('geoStatus').textContent='Getting location…';
  navigator.geolocation.getCurrentPosition(p=>{
    if(id!==locationVersion) return;
    devicePoint=[p.coords.latitude,p.coords.longitude];
    $('town').value='Current location';$('geoStatus').textContent='Location ready.';invalidate();
  },fail,{timeout:10000});
};
async function detail(r,point,description){
  const id=++detailVersion;
  $('name').textContent=r.taxon.preferred_common_name||r.taxon.name;
  $('latin').textContent=r.taxon.name;
  $('meta').textContent=description;
  $('source').href='https://www.inaturalist.org/observations/'+r.id;
  $('detail').showModal();
  if(r.positional_accuracy==null||r.positional_accuracy>100){
    $('soil').textContent='The observation location is too uncertain for a soil match.';return;
  }
  $('soil').textContent='Looking up mapped soil…';
  const query='SELECT TOP 1 c.compname FROM SDA_Get_Mukey_from_intersection_with_WktWgs84(\'POINT('+point[1]+' '+point[0]+')\') p JOIN component c ON c.mukey=p.mukey ORDER BY c.comppct_r DESC,c.cokey';
  try{
    const data=await json('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,format:'JSON'})});
    if(id===detailVersion) $('soil').textContent=data.Table?.[0]?.[0]?'Dominant mapped component: '+data.Table[0][0]+' (USDA NRCS).':'No mapped component returned for this point.';
  }catch{if(id===detailVersion) $('soil').textContent='USDA soil data is temporarily unavailable.'}
}
async function search(chosen){
  invalidate();
  const id=version, plant=$('plant').value.trim(), town=$('town').value.trim(), radius=+$('radius').value;
  if(!plant||!town){$('status').textContent='Enter a plant and a town or ZIP.';return}
  $('status').textContent='Finding sightings…';
  try{
    const options=chosen?[chosen]:await places(town);
    if(id!==version) return;
    if(!options.length){$('status').textContent='Location not found. Try a US ZIP or a town and state.';return}
    if(options.length>1){
      $('status').textContent='Choose the town you mean.';
      options.forEach(p=>action(p.label,()=>{$('town').value=p.label;search(p)}));return;
    }
    const center=options[0].point;
    map.setView(center,map.getBoundsZoom(L.latLng(center).toBounds(radius*3218.688)));
    const query=new URLSearchParams({taxon_name:species.get(plant.toLowerCase())||plant,iconic_taxa:'Plantae',lat:center[0],lng:center[1],radius:radius*1.609344,captive:'false',geo:'true',per_page:50,order_by:'observed_on',order:'desc'});
    const data=await json(api+'observations?'+query);
    if(id!==version)return;
    if(!Array.isArray(data.results))throw Error('Invalid observations');
    const rows=data.results.filter(r=>r.taxon && !r.obscured && [r.geoprivacy,r.taxon_geoprivacy].every(v=>!v||v==='open') && r.geojson?.coordinates?.length===2 && r.geojson.coordinates.every(Number.isFinite));
    $('status').textContent=rows.length?'Showing '+rows.length+' public sighting'+(rows.length===1?'':'s')+' near '+options[0].label+'.':'No public sightings found in this search.';
    if(!rows.length && radius<100)action('Widen radius',()=>{$('radius').selectedIndex++;search(options[0])});
    rows.forEach((r,i)=>{
      const point=[r.geojson.coordinates[1],r.geojson.coordinates[0]];
      const summary=(r.observed_on||'Date unavailable')+' · '+miles(center,point).toFixed(1)+' mi · iNaturalist';
      const label=r.taxon.preferred_common_name||r.taxon.name;
      const open=()=>detail(r,point,summary);
      const li=document.createElement('li'), button=document.createElement('button'), small=document.createElement('small');
      button.className='row';button.textContent=(i+1)+'. '+label;small.textContent=summary;button.append(small);button.onclick=open;li.append(button);$('rows').append(li);
      L.marker(point,{title:'Sighting '+(i+1)+': '+label,alt:'Open sighting '+(i+1),icon:L.divIcon({className:'pin',html:String(i+1),iconSize:[28,28]})}).on('click',open).addTo(pins);
    });
  }catch{
    if(id!==version)return;
    $('status').textContent='Search data is temporarily unavailable. Your settings are saved on this screen.';
    action('Retry',()=>search(chosen));
  }
}
$('search').onsubmit=e=>{e.preventDefault();search()};
