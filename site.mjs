import {browserScript} from './ui.mjs';

const sections = [
  ['/', 'Explore'], ['/about','About me'], ['/mission','Mission'], ['/contact','Contact & help'], ['/support','Support'],
];
const style = `
*{box-sizing:border-box}body{margin:0;background:#f2f4eb;color:#182d27;font:16px/1.5 system-ui,sans-serif}a{color:#24664e}button,input,select{font:inherit}button,a,input,select{outline-offset:4px}button{cursor:pointer}button:disabled{cursor:wait;opacity:.65}
header{background:#14382e;color:#f5f5e8;padding:12px clamp(18px,4vw,58px);display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}header a{color:inherit;text-decoration:none}.brand{font:1.7rem Georgia,serif}nav{display:flex;flex-wrap:wrap;gap:7px}nav a{padding:7px 10px;border-radius:6px}nav a:hover,nav a[aria-current]{background:#295345}
.workspace{display:grid;grid-template-columns:minmax(325px,400px) minmax(0,1fr);height:calc(100dvh - 61px);min-height:600px}.panel{background:#fffdf6;padding:24px;overflow:auto;border-right:1px solid #c8d3c7}.map-side{min-width:0;position:relative}#map{height:100%;background:#dce6d9}h1,h2{font:2rem/1.1 Georgia,serif;margin:0 0 12px}h2{font-size:1.4rem}.intro{margin:0 0 18px;color:#3a544b}label{display:block;font-weight:650;font-size:.95rem}input,select{display:block;width:100%;padding:7px 9px;margin-top:3px;border:1px solid #83978b;border-radius:6px;background:white;color:inherit}.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.field{margin-bottom:10px}.check{display:flex;align-items:center;gap:7px;font-weight:400;margin-top:8px}.check input{width:auto;margin:0}.primary{width:100%;margin-top:8px;background:#236247;color:white;border:0;border-radius:6px;padding:9px}.quick{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.quick button,.pin-button,.place{background:white;color:#20533f;border:1px solid #a0b6a8;border-radius:5px;padding:4px 8px}.place{width:100%;text-align:left;margin-top:3px}.hint,small{color:#435d52;font-size:.875rem}details{margin:10px 0}summary{cursor:pointer;color:#22533e;font-weight:600}#status{padding:9px;margin:14px 0;background:#edf4e9;border-radius:5px;font-size:.91rem}article{border-top:1px solid #cdd8ca;padding:13px 0}article h3{margin:0 0 4px;font-size:1rem}article p{margin:4px 0}.card-links{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.score{display:inline-block;background:#e3eee1;border-radius:5px;padding:1px 6px;font-size:.85rem}.guide{width:min(700px,90%);margin:clamp(28px,8vw,100px) auto;background:#fffdf6;padding:clamp(22px,5vw,55px);border:1px solid #cbd9cd;border-radius:12px}.guide p{max-width:62ch}.guide h1{font-size:2.5rem}.map-help{position:absolute;bottom:26px;left:12px;z-index:450;background:#fffff6;padding:5px 9px;border-radius:4px;font-size:.84rem}
dialog{width:min(420px,90vw);padding:32px;border:1px solid #afbdab;border-radius:14px;color:#193d30;background:#fffdf6;box-shadow:0 20px 70px #1234}dialog::backdrop{background:rgba(17,43,32,.54)}dialog h2{font-size:2rem}dialog p{line-height:1.55}
@media(max-width:720px){.workspace{height:auto;min-height:0;grid-template-columns:1fr}.map-side{grid-row:2;height:38vh;min-height:235px}.panel{border-right:none;overflow:visible}header{gap:5px}nav a{padding:4px 6px}}
`;

const explore = `<main class="workspace"><section class="panel" aria-labelledby="explore-title">
<h1 id="explore-title">Find wild fruit near you</h1><p class="intro">Plan a foraging walk with plant sightings from iNaturalist. Search by plant and town, then open a record to see what someone found and when.</p>
<form id="form">
<label>What plant?<input id="plant" value="Pawpaw" required maxlength="90" placeholder="Common or scientific name" autocomplete="off" aria-controls="plant-suggestions"></label>
<div id="plant-suggestions"></div>
<label>Where?<input id="place" placeholder="City and state, for example Richmond VA" autocomplete="off" aria-controls="suggestions"></label>
<div id="suggestions"></div><div class="quick"><button type="button" data-quick="Belmont, NC">Belmont, NC</button><button type="button" data-quick="Clemson, SC">Clemson, SC</button><button type="button" data-quick="Honolulu, HI">Honolulu, HI</button></div>
<small id="center">Belmont, NC</small>
<button class="primary" id="go">Find sightings</button><details><summary>Search options</summary><label class="check field"><input id="cultivated" type="checkbox"> Include cultivated plants</label><details><summary>Enter coordinates</summary><div class="row"><label>Latitude<input id="lat" value="35.24" type="number" min="-85" max="85" step="any" required></label><label>Longitude<input id="lon" value="-81.04" type="number" min="-180" max="180" step="any" required></label></div></details>
<label>Radius in miles<input id="miles" type="number" value="25" min="1" max="100" required></label>
</details><details><summary>Soil targets and ranking</summary>
<label>Rank by<select id="rank"><option>Best documented sightings</option><option>Closest soil match</option></select></label>
<label>Drainage target<select id="drain"><option value="">Any drainage</option><option>Well drained</option><option>Moderately well drained</option><option>Somewhat poorly drained</option><option>Poorly drained</option><option>Very poorly drained</option><option>Somewhat excessively drained</option><option>Excessively drained</option></select></label>
<div class="row"><label>Minimum pH<input type="number" id="lo" min="0" max="14" step=".1"></label><label>Maximum pH<input type="number" id="hi"  min="0" max="14" step=".1"></label></div>
<p class="hint">Best documented sorts by research grade, date, then location accuracy. Closest soil match compares the mapped soil with the drainage and pH you choose.</p></details>
</form>
<p id="status" role="status">Search wild sightings within 25 miles.</p>
<p class="hint">Before picking, confirm the plant’s identity, check access and collecting rules, and look for ripe fruit in person.</p><h2>Sightings</h2><section id="cards" aria-label="Search results"></section>
<p class="hint">USDA soil estimates describe the dominant mapped soil at 10 cm. Verify site conditions and access before fieldwork.</p>
</section><section class="map-side"><div id="map" aria-label="Map of plant sightings"></div><div class="map-help">Click the map to set the search center</div></section></main>
<dialog id="welcome" aria-labelledby="welcome-title" aria-describedby="welcome-copy"><h2 id="welcome-title">Welcome to PickTrail</h2><p id="welcome-copy">Plan your foraging walk with real sightings. Pick a plant and a town to see where people have spotted it. Open a sighting to check the date and photos before you head out.</p><form method="dialog"><button class="primary" autofocus>Explore PickTrail</button></form></dialog>
<script>
const welcome = document.getElementById('welcome');
let showWelcome = true;
try { showWelcome = !sessionStorage.getItem('picktrail-welcome-seen'); } catch {}
if (showWelcome && welcome.showModal) {
  welcome.showModal();
  welcome.addEventListener('close', () => {
    try { sessionStorage.setItem('picktrail-welcome-seen', '1'); } catch {}
    document.getElementById('plant').focus();
  });
}
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>${browserScript}</script>`;

function content(path, env) {
  if (path === '/about') return '<h1>About me</h1><p>I’m Peter McGrath, an independent researcher interested in GIS, native plants, and field research. I built PickTrail to help people use public plant observations and soil maps when they’re deciding where to go in the field.</p><p>I’m testing how often the tool helps people choose worthwhile sites and where its soil estimates need field verification.</p>';
  if (path === '/mission') return '<h1>Mission</h1><p>Help researchers and foragers choose where to look by bringing plant sightings and mapped soils together.</p><p>PickTrail uses <a href="https://www.inaturalist.org/">iNaturalist</a> observations, <a href="https://sdmdataaccess.sc.egov.usda.gov/">USDA Soil Data Access</a> estimates, and <a href="https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html">U.S. Census place coordinates</a>. The map shows what’s known about each candidate and what still needs to be checked on the ground.</p>';
  if (path === '/contact') {
    const email = String(env.CONTACT_EMAIL ?? '');
    const valid = /^[A-Z0-9._+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email);
    return '<h1>Contact &amp; help</h1><p>For a search issue, include the species, search area, and the message shown below the search button. To report a soil issue, include the iNaturalist observation link and what you saw in the field.</p>' + (valid ? '<p><a href="mailto:'+ email +'">Email the project</a></p>' : '<p>The project contact address will be added before the public launch.</p>');
  }
  const url = String(env.SUPPORT_URL ?? '');
  return '<h1>Support the field map</h1><p>If this helped you plan a field visit, an optional tip helps cover hosting and field checks. Searching the map is free.</p>' + (/^https:\/\/ko-fi\.com\/[a-zA-Z0-9_-]+\/?$/.test(url) ? '<p><a href="'+ url +'">Leave a tip on Ko-fi</a></p>' : '<p>Tips will open when the project’s Ko-fi page is connected.</p>');
}

export function renderPage(path, env) {
  const navigation = sections.map(([href, name]) => '<a href="'+href+'"'+(href===path?' aria-current="page"':'')+'>'+name+'</a>').join('');
  const pageTitle = sections.find(([href]) => href === path)[1];
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+pageTitle+' | PickTrail</title>'
    + (path==='/'?'<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">':'')
    + '<style>'+style+'</style><header><a class="brand" href="/">PickTrail</a><nav aria-label="Main navigation">'+navigation+'</nav></header>'
    + (path==='/'?explore:'<main class="guide">'+content(path,env)+'</main>')+'</html>';
}
