/* FLAVIUS NAVIGATOR LIVE V2 — endpoint-uri publice pentru demonstrație.
   Nu introduce chei API secrete în acest fișier: JavaScript-ul este public.
   Pentru producție, folosește furnizori cu termeni comerciali și backend propriu.
*/
window.FLAVIUS_MAP_CONFIG = Object.freeze({
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  geocodingUrl: 'https://nominatim.openstreetmap.org/search',
  routingUrl: 'https://router.project-osrm.org/route/v1/driving',
  maxSearchResults: 5,
  offRouteMeters: 80,
  rerouteCooldownMs: 20000,
  announceWithinMeters: 350
});
