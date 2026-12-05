# PickTrail

Search public plant sightings near a US town, ZIP code, or your current location. Open a numbered map marker or list result to inspect its date, distance, iNaturalist record, and USDA mapped soil component when the observation has sufficient location accuracy.

Run `python3 -m http.server 8000` from this directory and open http://localhost:8000. No install, build step or API key is required. For GitHub Pages, publish the root of the main branch. Use HTTPS or localhost for device location.

Search shows eligible public locations among up to 50 recent iNaturalist records per request. It excludes obscured and cultivated observations. Typed town lookup uses Open-Meteo geocoding, ZIP lookup uses Zippopotam.us, and the map uses Leaflet and OpenStreetMap tiles. Running a search sends the selected location and plant to the observation provider. Selecting a sufficiently precise sighting requests its mapped soil from USDA. Provider outages and browser cross-origin restrictions may limit availability. See PICKTRAIL-UX.md for the interaction guide.
