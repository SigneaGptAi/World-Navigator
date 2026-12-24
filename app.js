(() => {
'use strict';
const cfg = window.FLAVIUS_MAP_CONFIG;
const $ = id => document.getElementById(id);
const map = L.map('map', { zoomControl: true, worldCopyJump: true }).setView([45.2, 9.8], 6);
L.tileLayer(cfg.tileUrl, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>' }).addTo(map);

let startMarker = null, endMarker = null, routeLine = null, userMarker = null, userCircle = null;
let activeRoute = null, destination = null, watchId = null, navigating = false, voiceEnabled = false;
let rerouting = false, lastRerouteAt = 0, offRouteCount = 0, announcedSteps = new Set(), lastSpoken = '';
const startIcon = L.divIcon({ className: '', html: '<div class="map-pin-start"></div>', iconSize: [18,18], iconAnchor: [9,9] });
const endIcon = L.divIcon({ className: '', html: '<div class="map-pin-end"></div>', iconSize: [18,18], iconAnchor: [9,9] });
const userIcon = L.divIcon({ className: '', html: '<div class="map-pin-user"></div>', iconSize: [22,22], iconAnchor: [11,11] });
const setStatus = message => { $('routeStatus').textContent = message; };
const escapeText = value => String(value ?? '');
function popupText(label, value) { const el = document.createElement('div'); el.textContent = `${label}: ${escapeText(value)}`; return el; }
function distanceText(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m'; }
function durationText(s) { const mins = Math.round(s / 60); if (mins < 60) return mins + ' min'; const h = Math.floor(mins / 60), m = mins % 60; return h + ' h ' + (m ? m + ' min' : ''); }
function getPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Acest browser nu oferă localizare GPS.'));
    navigator.geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }), e => {
      const messages = { 1: 'Permisiunea GPS a fost refuzată. Activează locația în setările browserului.', 2: 'Poziția GPS nu este disponibilă.', 3: 'GPS-ul a depășit timpul de așteptare.' };
      reject(new Error(messages[e.code] || 'Nu am putut obține poziția GPS.'));
    }, { enableHighAccuracy: true, timeout: 18000, maximumAge: options.fresh ? 0 : 10000 });
  });
}
async function requestJson(url, label) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 18000);
  try { const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } }); if (!response.ok) throw new Error(`${label} indisponibil (${response.status}).`); return await response.json(); }
  catch (error) { if (error.name === 'AbortError') throw new Error(`${label}: timpul de răspuns a expirat.`); throw error; }
  finally { clearTimeout(timer); }
}
async function geocode(query) {
  const url = new URL(cfg.geocodingUrl); url.searchParams.set('format', 'jsonv2'); url.searchParams.set('limit', String(cfg.maxSearchResults || 5)); url.searchParams.set('q', query);
  const data = await requestJson(url, 'Căutarea');
  if (!Array.isArray(data) || !data.length) throw new Error('Nu am găsit această adresă. Încearcă un nume mai precis.');
  return { lat: Number(data[0].lat), lon: Number(data[0].lon), label: data[0].display_name };
}
function instruction(step) {
  const maneuver = step.maneuver || {}, type = maneuver.type || 'continue', modifier = maneuver.modifier || '';
  const ro = { depart: 'Pornește', arrive: 'Ai ajuns la destinație', turn: 'Virează', 'new name': 'Continuă', merge: 'Încadrează-te', 'on ramp': 'Intră pe rampă', 'off ramp': 'Ieși de pe rampă', fork: 'La bifurcație', roundabout: 'Intră în sensul giratoriu', rotary: 'Continuă în sensul giratoriu', 'end of road': 'La capătul drumului', continue: 'Continuă', notification: 'Continuă' };
  const it = { depart: 'Parti', arrive: 'Sei arrivato a destinazione', turn: 'Svolta', 'new name': 'Continua', merge: 'Immettiti', 'on ramp': 'Entra sulla rampa', 'off ramp': 'Esci dalla rampa', fork: 'Al bivio', roundabout: 'Entra nella rotonda', rotary: 'Continua nella rotonda', 'end of road': 'Alla fine della strada', continue: 'Continua', notification: 'Continua' };
  const en = { depart: 'Start', arrive: 'You have arrived', turn: 'Turn', 'new name': 'Continue', merge: 'Merge', 'on ramp': 'Take the ramp', 'off ramp': 'Take the exit', fork: 'At the fork', roundabout: 'Enter the roundabout', rotary: 'Continue around the roundabout', 'end of road': 'At the end of the road', continue: 'Continue', notification: 'Continue' };
  const lang = $('voiceLanguage').value, dict = lang === 'it-IT' ? it : lang === 'en-US' ? en : ro;
  const directions = lang === 'it-IT' ? { left: 'a sinistra', right: 'a destra', straight: 'dritto', 'slight left': 'leggermente a sinistra', 'slight right': 'leggermente a destra', 'sharp left': 'decisamente a sinistra', 'sharp right': 'decisamente a destra', uturn: 'fai inversione' } : lang === 'en-US' ? { left: 'left', right: 'right', straight: 'straight', 'slight left': 'slight left', 'slight right': 'slight right', 'sharp left': 'sharp left', 'sharp right': 'sharp right', uturn: 'make a U-turn' } : { left: 'la stânga', right: 'la dreapta', straight: 'înainte', 'slight left': 'ușor la stânga', 'slight right': 'ușor la dreapta', 'sharp left': 'brusc la stânga', 'sharp right': 'brusc la dreapta', uturn: 'întoarce-te' };
  const base = dict[type] || dict.continue; const direction = directions[modifier] || modifier; const road = step.name ? (lang === 'it-IT' ? ' su ' : lang === 'en-US' ? ' on ' : ' pe ') + step.name : '';
  return `${base}${direction ? ' ' + direction : ''}${road}`;
}
function speak(text) {
  if (!voiceEnabled || !('speechSynthesis' in window) || !text || text === lastSpoken) return;
  lastSpoken = text; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = $('voiceLanguage').value; utterance.rate = 0.94; window.speechSynthesis.speak(utterance);
}
function clearRoute() {
  [startMarker, endMarker, routeLine].forEach(layer => { if (layer) map.removeLayer(layer); });
  startMarker = endMarker = routeLine = null; activeRoute = null; announcedSteps.clear(); $('routeSummary').hidden = true; $('steps').replaceChildren(); $('startNavBtn').disabled = true;
}
function renderSteps(steps) {
  const container = $('steps'); container.replaceChildren();
  steps.forEach((step, index) => {
    const row = document.createElement('div'); row.className = 'step';
    const number = document.createElement('i'); number.textContent = `${index + 1}.`;
    const text = document.createElement('span'); text.textContent = `${instruction(step)} · ${distanceText(step.distance)}`;
    row.append(number, text); container.append(row);
  });
}
async function calculateRoute(origin, dest, isReroute = false) {
  const url = `${cfg.routingUrl}/${origin.lon},${origin.lat};${dest.lon},${dest.lat}?overview=full&geometries=geojson&steps=true&alternatives=false&continue_straight=true`;
  const data = await requestJson(url, 'Rutarea');
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('Nu s-a găsit un traseu rutier între aceste puncte.');
  const route = data.routes[0], coordinates = route.geometry.coordinates.map(c => [c[1], c[0]]);
  if (routeLine) map.removeLayer(routeLine); if (startMarker) map.removeLayer(startMarker); if (endMarker) map.removeLayer(endMarker);
  routeLine = L.polyline(coordinates, { color: '#12b9d0', weight: 6, opacity: .9, lineCap: 'round' }).addTo(map);
  startMarker = L.marker([origin.lat, origin.lon], { icon: startIcon }).addTo(map).bindPopup(popupText('Plecare', origin.label || 'Poziția GPS'));
  endMarker = L.marker([dest.lat, dest.lon], { icon: endIcon }).addTo(map).bindPopup(popupText('Destinație', dest.label));
  announcedSteps.clear();
  activeRoute = { route, steps: route.legs?.[0]?.steps || [], coordinates };
  $('distance').textContent = distanceText(route.distance); $('duration').textContent = durationText(route.duration); $('routeSummary').hidden = false;
  renderSteps(activeRoute.steps); $('startNavBtn').disabled = false;
  if (!isReroute) map.fitBounds(routeLine.getBounds(), { padding: [35, 35] });
  return route;
}
async function drawRoute() {
  const to = $('to').value.trim(), from = $('from').value.trim();
  if (!to) { setStatus('Scrie destinația.'); $('to').focus(); return; }
  $('routeBtn').disabled = true; $('routeBtn').textContent = 'Se calculează ruta…'; clearRoute(); stopNavigation(false);
  try {
    const origin = !from || /locația mea|locatia mea|gps/i.test(from) ? await getPosition() : await geocode(from);
    destination = await geocode(to);
    await calculateRoute(origin, destination);
    setStatus('Rută calculată. Poți porni navigarea GPS live.');
  } catch (error) { setStatus(error.message); }
  finally { $('routeBtn').disabled = false; $('routeBtn').innerHTML = 'Caută și trasează ruta <span>→</span>'; }
}
function updateUserPosition(position) {
  const lat = position.coords.latitude, lon = position.coords.longitude, accuracy = position.coords.accuracy;
  if (userMarker) userMarker.setLatLng([lat, lon]); else userMarker = L.marker([lat, lon], { icon: userIcon }).addTo(map);
  if (userCircle) userCircle.setLatLng([lat, lon]).setRadius(Math.max(accuracy || 0, 10)); else userCircle = L.circle([lat, lon], { radius: Math.max(accuracy || 0, 10), color: '#26c98b', fillOpacity: .07, weight: 1 }).addTo(map);
  $('gpsInfo').textContent = `GPS activ · Precizie aproximativă ${Math.round(accuracy)} m`;
  if (navigating && !map.getBounds().pad(-0.2).contains([lat, lon])) map.panTo([lat, lon], { animate: true, duration: 0.35 });
  if (navigating && activeRoute) checkRouteProgress(lat, lon);
}
function haversine(a, b) { const rad = n => n * Math.PI / 180, dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]); const x = Math.sin(dLat/2)**2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon/2)**2; return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x)); }
function pointSegmentDistance(point, a, b) {
  const latScale = 111320, lonScale = 111320 * Math.cos(point[0] * Math.PI / 180);
  const p = [point[1] * lonScale, point[0] * latScale], v = [a[1] * lonScale, a[0] * latScale], w = [b[1] * lonScale, b[0] * latScale];
  const dx = w[0]-v[0], dy = w[1]-v[1], len = dx*dx+dy*dy; const t = len ? Math.max(0, Math.min(1, ((p[0]-v[0])*dx+(p[1]-v[1])*dy)/len)) : 0;
  return Math.hypot(p[0]-(v[0]+t*dx), p[1]-(v[1]+t*dy));
}
function distanceFromRoute(lat, lon) { const coords = activeRoute?.coordinates || []; let min = Infinity; for (let i=1;i<coords.length;i++) min = Math.min(min, pointSegmentDistance([lat,lon], coords[i-1], coords[i])); return min; }
function checkRouteProgress(lat, lon) {
  const offBy = distanceFromRoute(lat, lon);
  if (offBy > (cfg.offRouteMeters || 80)) offRouteCount++; else offRouteCount = 0;
  if (offRouteCount >= 3 && !rerouting && Date.now() - lastRerouteAt > (cfg.rerouteCooldownMs || 20000)) { rerouteFrom({ lat, lon, label: 'Poziția GPS' }); return; }
  const steps = activeRoute.steps;
  for (let i=0;i<steps.length;i++) {
    if (announcedSteps.has(i)) continue;
    const loc = steps[i].maneuver?.location; if (!loc) continue;
    const meters = haversine([lat,lon], [loc[1],loc[0]]);
    if (meters < (cfg.announceWithinMeters || 350)) {
      announcedSteps.add(i); const message = `${instruction(steps[i])}. ${$('voiceLanguage').value === 'it-IT' ? 'Tra' : $('voiceLanguage').value === 'en-US' ? 'In' : 'În'} ${distanceText(meters)}.`; speak(message); break;
    }
  }
  if (endMarker && haversine([lat,lon], endMarker.getLatLng().toArray()) < 35) { speak($('voiceLanguage').value === 'it-IT' ? 'Sei arrivato a destinazione.' : $('voiceLanguage').value === 'en-US' ? 'You have arrived.' : 'Ai ajuns la destinație.'); stopNavigation(); setStatus('Ai ajuns la destinație.'); }
}
async function rerouteFrom(origin) {
  rerouting = true; lastRerouteAt = Date.now(); offRouteCount = 0; setStatus('Te-ai abătut de la traseu. Se recalculează ruta…');
  try { await calculateRoute(origin, destination, true); setStatus('Traseu recalculat automat. Continuă cu atenție.'); speak($('voiceLanguage').value === 'it-IT' ? 'Percorso ricalcolato.' : $('voiceLanguage').value === 'en-US' ? 'Route recalculated.' : 'Traseu recalculat.'); }
  catch (error) { setStatus(`Nu am putut recalcula traseul: ${error.message}`); }
  finally { rerouting = false; }
}
function startNavigation() {
  if (!activeRoute || !destination) return;
  if (!navigator.geolocation) { setStatus('GPS-ul nu este disponibil în acest browser.'); return; }
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  navigating = true; $('startNavBtn').hidden = true; $('stopNavBtn').hidden = false;
  watchId = navigator.geolocation.watchPosition(updateUserPosition, error => { const msg = error.code === 1 ? 'Permisiunea GPS a fost refuzată.' : 'Semnalul GPS este temporar indisponibil.'; $('gpsInfo').textContent = msg; setStatus(msg); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 });
  setStatus('Navigare live activă. Urmărește indicatoarele rutiere.'); speak($('voiceLanguage').value === 'it-IT' ? 'Navigazione avviata.' : $('voiceLanguage').value === 'en-US' ? 'Navigation started.' : 'Navigarea a început.');
}
function stopNavigation(showMessage = true) {
  navigating = false; if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId); watchId = null;
  $('startNavBtn').hidden = false; $('stopNavBtn').hidden = true; $('gpsInfo').textContent = 'GPS oprit.';
  if (showMessage) setStatus('Navigarea live a fost oprită.'); if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
async function locate() {
  try { setStatus('Se caută poziția GPS…'); const p = await getPosition(); updateUserPosition({ coords: { latitude: p.lat, longitude: p.lon, accuracy: p.accuracy } }); map.setView([p.lat,p.lon], 16); if (!$('from').value) $('from').value = 'Locația mea'; setStatus('Poziție GPS obținută.'); }
  catch (error) { setStatus(error.message); }
}
$('routeBtn').addEventListener('click', drawRoute);
$('to').addEventListener('keydown', e => { if (e.key === 'Enter') drawRoute(); }); $('from').addEventListener('keydown', e => { if (e.key === 'Enter') drawRoute(); });
$('swap').addEventListener('click', () => { const value = $('from').value; $('from').value = $('to').value; $('to').value = value; });
$('useLocation').addEventListener('click', locate); $('locateBtn').addEventListener('click', locate); $('startNavBtn').addEventListener('click', startNavigation); $('stopNavBtn').addEventListener('click', () => stopNavigation());
$('voiceBtn').addEventListener('click', () => { voiceEnabled = !voiceEnabled; $('voiceBtn').setAttribute('aria-pressed', String(voiceEnabled)); $('voiceBtn').textContent = voiceEnabled ? '🔊 Vocea este activă' : '🔈 Activează vocea'; if (!voiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel(); else speak($('voiceLanguage').value === 'it-IT' ? 'Voce attivata.' : $('voiceLanguage').value === 'en-US' ? 'Voice guidance enabled.' : 'Ghidarea vocală este activată.'); });
$('voiceLanguage').addEventListener('change', () => { lastSpoken = ''; });
$('zoomWorld').addEventListener('click', () => map.setView([20,0],2));
$('fullscreenBtn').addEventListener('click', async () => { const panel = $('.map-panel'); try { if (!document.fullscreenElement) await panel.requestFullscreen(); else await document.exitFullscreen(); setTimeout(() => map.invalidateSize(), 250); } catch { setStatus('Ecranul complet nu este disponibil.'); } });
let installPrompt;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('installBtn').hidden = false; });
$('installBtn').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('installBtn').hidden = true; });
function connectionStatus() { const online = navigator.onLine; $('connectionLabel').textContent = online ? 'ONLINE' : 'OFFLINE'; $('connectionDot').classList.toggle('offline', !online); }
window.addEventListener('online', connectionStatus); window.addEventListener('offline', connectionStatus); connectionStatus();
window.addEventListener('pagehide', () => { if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
})();
