# FLAVIUS NAVIGATOR LIVE — V2.0

Aplicație web progresivă (PWA), adaptată pentru telefon și desktop. Proiectul păstrează baza FLAVIUS NAVIGATOR LIVE V1 și adaugă ghidare vocală, urmărire GPS în timpul navigării și recalculare automată după abaterea de la traseu.

## Funcții V2

- Hartă interactivă globală bazată pe OpenStreetMap.
- Căutare la cerere pentru adrese și localități.
- Planificare de traseu auto, distanță, durată estimată și pași de traseu.
- GPS la cerere și urmărire continuă cât timp navigarea live este pornită.
- Detectarea abaterii de la traseu și încercare de recalculare automată.
- Ghidare vocală în română, italiană și engleză, prin funcția Speech Synthesis a browserului.
- PWA instalabilă și interfață responsive.
- Cache pentru fișierele aplicației; serviciile externe și hărțile nu sunt disponibile offline prin acest cache.
- Rezultatele serviciilor externe sunt introduse în interfață ca text, nu ca HTML executabil.

## Publicare pe GitHub Pages

1. Descarcă și dezarhivează proiectul.
2. Creează pe GitHub un repository nou, de exemplu `flavius-navigator-live`.
3. Încarcă **conținutul folderului** `FLAVIUS_NAVIGATOR_LIVE` în rădăcina repository-ului (fișierele `index.html`, `app.js`, `style.css` etc. trebuie să fie direct în rădăcină).
4. Deschide repository-ul → **Settings** → **Pages**.
5. La **Build and deployment**, alege **Deploy from a branch**.
6. Selectează branch-ul `main` și folderul `/(root)`, apoi apasă **Save**.
7. Așteaptă publicarea. Adresa va fi `https://NUME-UTILIZATOR.github.io/flavius-navigator-live/`.
8. Deschide adresa în Chrome. Pe Android, folosește meniul ⋮ → **Instalează aplicația** sau **Adaugă la ecranul de pornire**.

GitHub Pages oferă hosting static HTTPS. Nu rulează un server propriu pentru hărți, căutare sau rutare.

## Cerințe și limitări reale

- GPS și instalarea PWA necesită HTTPS (GitHub Pages oferă HTTPS) sau `localhost` pentru testare.
- Ghidarea vocală folosește vocile disponibile pe dispozitiv/browser. Nu este ghidare vocală turn-by-turn certificată; anunțurile sunt declanșate aproximativ în apropierea punctelor de manevră.
- Recalcularea automată depinde de permisiunea GPS, conexiune la internet și disponibilitatea serverului de rutare.
- Durata OSRM este o estimare de rutare, **nu trafic rutier live**. Aplicația nu primește incidente, ambuteiaje sau limite dinamice de viteză.
- Cache-ul PWA păstrează fișierele aplicației, nu descarcă hărți offline. Harta, căutarea și rutarea au nevoie de internet.
- Acoperirea OpenStreetMap variază în funcție de contribuțiile disponibile în fiecare zonă.
- Nu utiliza aplicația ca unic mijloc de orientare în situații critice. Respectă indicatoarele și legislația rutieră.

## Servicii implicite de demonstrație

- Hărți: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- Căutare: `https://nominatim.openstreetmap.org/search`
- Rutare: `https://router.project-osrm.org/route/v1/driving`

Aceste servicii publice au politici, limite și disponibilitate proprie. Nu sunt un SLA și nu trebuie presupus că pot susține trafic comercial sau utilizare intensă.

Înainte de lansarea comercială:

1. Alege un furnizor de hărți/tiles care permite volumul și utilizarea comercială dorite sau găzduiește infrastructura proprie.
2. Folosește un furnizor de geocodare potrivit utilizării; serviciul public Nominatim are reguli stricte și nu este destinat autocomplete-ului sau solicitărilor intensive.
3. Configurează un backend propriu ori un furnizor rutare cu termeni comerciali și capacitate adecvată.
4. Nu pune chei API secrete în `config.js`, `app.js` sau în orice fișier public. Cheile trebuie păstrate pe server.
5. Adaugă politica de confidențialitate, termenii, datele operatorului și procedurile de suport înainte de distribuirea către public.

## Confidențialitate

- Aplicația nu trimite poziția GPS până când utilizatorul nu acordă permisiunea și pornește funcția GPS/navigarea.
- Poziția GPS este folosită local pentru afișare, verificarea traseului și solicitarea unei rute noi. Solicitarea de rutare către serviciul extern conține coordonatele necesare calculului.
- Nu există conturi, analiză comportamentală sau bază de date proprie în această versiune.
- Pentru a opri urmărirea GPS, apasă **Oprește navigarea** sau închide pagina.

## Testare locală

Cu Python 3, din folderul proiectului:

```bash
python -m http.server 8080
```

Apoi deschide `http://localhost:8080`.

## Licențe și atribuire

Datele OpenStreetMap sunt disponibile sub ODbL și trebuie atribuite vizibil contributorilor. Leaflet este distribuit sub licența BSD-2-Clause. Consultă termenii furnizorilor externi înainte de utilizare publică sau comercială.

- OpenStreetMap: https://www.openstreetmap.org/copyright
- Politica tile OSM: https://operations.osmfoundation.org/policies/tiles/
- Politica Nominatim: https://operations.osmfoundation.org/policies/nominatim/
- OSRM demo: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
- Leaflet: https://leafletjs.com/
