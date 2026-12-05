// Keep the browser program as source text so the Worker bundler cannot
// insert references to its own runtime helpers into the page.
export const browserScript = String.raw`(function () {
  const by = id => document.getElementById(id);
  const status = message => { by('status').textContent = message; };
  let rows = [];
  let selected = {label:'Belmont, NC',lat:35.24,lon:-81.04};
  let chosenTaxon = null;
  let areaCircle;
  let map;
  let pins;
  try {
    map = L.map('map').setView([selected.lat,selected.lon],9);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => {
      document.querySelector('.map-help').textContent = 'Some map tiles could not load. You can still search by city and open sightings below.';
    }).addTo(map);
    pins = L.layerGroup().addTo(map);
    map.on('click', event => {
      const {lat,lng} = event.latlng.wrap();
      setCenter({label:'Map point',lat,lon:lng}, false);
    });
  } catch {
    map = null;
    pins = null;
    by('map').textContent = 'The map did not load. Search by place or coordinates.';
    document.querySelector('.map-help').hidden = true;
  }

  function drawArea() {
    if (!map) return;
    if (areaCircle) areaCircle.remove();
    const radius = by('miles').valueAsNumber;
    if (radius >= 1 && radius <= 100 && selected) {
      areaCircle = L.circle([selected.lat,selected.lon],{
        radius:radius * 1609.344, color:'#2d6d50', fillOpacity:.08, interactive:false,
      }).addTo(map);
    }
  }

  function setCenter(place, recenter = true) {
    placeLookup.cancel();
    selected = place;
    by('place').value = place.label === 'Map point' || place.label === 'Entered coordinates' ? '' : place.label;
    by('lat').value = place.lat.toFixed(5);
    by('lon').value = place.lon.toFixed(5);
    by('center').textContent = 'Center: '+place.label+' ('+place.lat.toFixed(3)+', '+place.lon.toFixed(3)+')';
    by('suggestions').replaceChildren();
    drawArea();
    if (recenter && areaCircle) map.fitBounds(areaCircle.getBounds());
  }

  by('miles').oninput = drawArea;
  function configureSuggestions({input, list, endpoint, choose, onEdit, valueFor, empty, unavailable}) {
    let timer;
    let request;
    function cancel() {
      clearTimeout(timer);
      request?.abort();
    }
    input.addEventListener('input', () => {
      cancel();
      onEdit();
      list.replaceChildren();
      const term = input.value.trim();
      if (term.length < 2) return;
      timer = setTimeout(async () => {
        const controller = new AbortController();
        request = controller;
        try {
          const response = await fetch(endpoint+'?q='+encodeURIComponent(term),{signal:controller.signal});
          if (!response.ok) throw new Error();
          const suggestions = await response.json();
          if (controller.signal.aborted || term !== input.value.trim()) return;
          if (!suggestions.length) list.textContent = empty;
          for (const suggestion of suggestions) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'place';
            button.textContent = valueFor(suggestion);
            button.onclick = () => {
              cancel();
              choose(suggestion);
              list.replaceChildren();
            };
            list.append(button);
          }
        } catch (error) {
          if (!controller.signal.aborted) list.textContent = unavailable;
        }
      }, 260);
    });
    input.addEventListener('keydown', event => {
      const first = list.querySelector('button');
      if (!first) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        first.focus();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        first.click();
      } else if (event.key === 'Escape') {
        cancel();
        list.replaceChildren();
      }
    });
    return {cancel};
  }

  const placeLookup = configureSuggestions({
    input:by('place'),list:by('suggestions'),endpoint:'/api/places',choose:setCenter,
    valueFor:place=>place.label,
    onEdit:()=>{
      selected = null;
      drawArea();
      by('center').textContent = 'Select a suggested place or click the map.';
    },
    empty:'No matching Census place. Try a nearby city, the map, or coordinates.',
    unavailable:'Place search is unavailable. Use the map or enter coordinates.',
  });

  configureSuggestions({
    input:by('plant'),list:by('plant-suggestions'),endpoint:'/api/taxa',
    valueFor:taxon=>taxon.common ? taxon.common+' · '+taxon.name : taxon.name,
    choose:taxon=>{
      chosenTaxon = taxon;
      by('plant').value = taxon.common || taxon.name;
      status('Selected '+(taxon.common ? taxon.common+' ('+taxon.name+')' : taxon.name)+'. Click Find sightings to search.');
    },
    onEdit:()=>{chosenTaxon = null;},
    empty:'No suggestion. Try another spelling or enter the scientific name.',
    unavailable:'Plant suggestions are unavailable. You can search by scientific name.',
  });

  const quick = {
    'Belmont, NC':{lat:35.24,lon:-81.04},
    'Honolulu, HI':{lat:21.31,lon:-157.86},
    'Clemson, SC':{lat:34.68,lon:-82.84},
  };
  for (const button of document.querySelectorAll('[data-quick]')) {
    button.onclick = () => setCenter({label:button.dataset.quick,...quick[button.dataset.quick]});
  }
  for (const key of ['lat','lon']) {
    by(key).onchange = () => {
      const lat = by('lat').valueAsNumber;
      const lon = by('lon').valueAsNumber;
      if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<=85 && Math.abs(lon)<=180) {
        setCenter({label:'Entered coordinates',lat,lon});
      } else {
        selected = null;
        by('center').textContent = 'Enter valid coordinates.';
      }
    };
  }

  const score = row => {
    if (!row.soil) return null;
    const [name, drainage, ph] = row.soil;
    const target = by('drain').value;
    const min = by('lo').valueAsNumber;
    const max = by('hi').valueAsNumber;
    const usePh = Number.isFinite(min) || Number.isFinite(max);
    const total = Number(Boolean(target)) + Number(usePh);
    if (!total || (target && !drainage) || (usePh && (ph == null || ph === ''))) return null;
    const matches = Number(Boolean(target) && drainage === target)
      + Number(usePh && (!Number.isFinite(min) || +ph >= min) && (!Number.isFinite(max) || +ph <= max));
    return {matches,total};
  };

  function render() {
    const list = by('cards');
    list.replaceChildren();
    pins?.clearLayers();
    if (by('lo').value && by('hi').value && by('lo').valueAsNumber > by('hi').valueAsNumber) {
      list.textContent = 'Minimum pH must be below or equal to maximum pH.';
      return;
    }
    const evidence = (a,b) => Number(b.grade==='research') - Number(a.grade==='research')
      || String(b.date ?? '').localeCompare(String(a.date ?? ''))
      || (a.acc ?? Infinity) - (b.acc ?? Infinity);
    const sortSoil = by('rank').selectedIndex === 1;
    const sorted = rows.map(row => ({row, fit:score(row)})).sort((a,b) => {
      return (sortSoil ? (b.fit?.matches ?? -1) - (a.fit?.matches ?? -1) : 0) || evidence(a.row,b.row);
    });
    sorted.forEach(({row,fit}, i) => {
      const card = document.createElement('article');
      const title = document.createElement('h3');
      title.textContent = (i+1)+'. '+row.name;
      card.append(title);
      const details = [
        [row.date ?? 'Date unknown',row.grade==='research'?'Research grade':'Community ID',row.acc==null?'Location accuracy unknown':row.acc+' m location accuracy',...(row.cultivated ? ['Cultivated'] : [])].join(' · '),
        row.soil ? [row.soil[0] ?? 'Soil component unknown',row.soil[1] ?? 'Drainage unknown','pH '+(row.soil[2] ?? 'unknown')].join(' · ') : row.note,
      ];
      for (const detail of details) {
        const p = document.createElement('p');
        p.textContent = detail ?? 'Checking mapped soil…';
        card.append(p);
      }
      if (fit) {
        const label = document.createElement('small');
        label.className = 'score';
        label.textContent = fit.matches+' of '+fit.total+' soil targets matched';
        card.append(label);
      }
      const links = document.createElement('div');
      links.className = 'card-links';
      const link = document.createElement('a');
      link.href = 'https://www.inaturalist.org/observations/'+encodeURIComponent(row.id);
      link.textContent = 'iNaturalist observation'+(row.user ? ' · '+row.user : '');
      links.append(link);
      if (map) {
        const popup = document.createElement('strong');
        popup.textContent = title.textContent;
        const pin = L.marker([row.lat,row.lon]).bindPopup(popup).addTo(pins);
        const focus = document.createElement('button');
        focus.type = 'button';
        focus.className = 'pin-button';
        focus.textContent = 'Show on map';
        focus.onclick = () => {
          map.setView([row.lat,row.lon],Math.max(13,map.getZoom()));
          pin.openPopup();
          by('map').scrollIntoView({block:'nearest'});
        };
        links.append(focus);
      }
      card.append(links);
      list.append(card);
    });
  }

  async function matchSoil(row) {
    if (row.acc == null || row.acc > 100) {
      row.note = 'Soil unranked · location accuracy is unknown or exceeds 100 m';
      return;
    }
    try {
      const query = new URLSearchParams({lat:row.lat,lon:row.lon});
      const response = await fetch('/api/soil?'+query);
      if (!response.ok) throw new Error();
      row.soil = await response.json();
      row.note = 'No mapped soil record returned';
    } catch {
      row.note = 'USDA soil lookup unavailable';
    }
  }

  for (const id of ['rank','drain','lo','hi']) by(id).oninput = render;
  by('form').onsubmit = async event => {
    event.preventDefault();
    if (!selected) {
      status('Select a city, click the map or enter coordinates before searching.');
      return;
    }
    by('go').disabled = true;
    rows = [];
    render();
    status('Loading iNaturalist sightings…');
    const query = new URLSearchParams({
      species:chosenTaxon?.name ?? by('plant').value,
      lat:selected.lat,lon:selected.lon,miles:by('miles').value,
      cultivated:String(by('cultivated').checked),
    });
    if (chosenTaxon) query.set('taxon_id',chosenTaxon.id);
    try {
      const response = await fetch('/api/search?'+query);
      if (!response.ok) throw new Error();
      rows = await response.json();
      if (!rows.length) {
        status('No eligible sightings near '+(selected?.label ?? 'this location')+' within '+query.get('miles')+' miles. Try a larger radius or include cultivated sightings.');
        return;
      }
      render();
      if (map) map.fitBounds(L.latLngBounds(rows.map(row=>[row.lat,row.lon])),{padding:[35,35],maxZoom:13});
      status(rows.length+' sightings · matching soils…');
      for (let i = 0; i < rows.length; i += 3) {
        await Promise.all(rows.slice(i,i+3).map(matchSoil));
        render();
      }
      const matched = rows.filter(row=>row.soil).length;
      status(rows.length+' '+(rows.length===1?'sighting':'sightings')+' · '+matched+' matched soil '+(matched===1?'record':'records'));
    } catch {
      status('The observation service could not complete this search. Please retry.');
    } finally {
      by('go').disabled = false;
    }
  };
  setCenter(selected);
})();`;
