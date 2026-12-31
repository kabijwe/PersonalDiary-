# Kabijwe — My Living Diary

A mobile-first, installable PWA starter for a Nepali-first personal diary and literary journal.

## Run locally
No build step or package installation is required.

### Option A: Python
```bash
cd kabijwe
python3 -m http.server 8000
```
Open `http://localhost:8000`.

### Option B: Node
```bash
npx serve .
```

For PWA installation and service-worker offline caching, use localhost or HTTPS (not `file://`).

## Included in this starter
- Responsive mobile and desktop interface
- Diary entries with private/draft/public-intent labels, search and filtering; every post opens as a full Letterhead reading page with its saved context snapshot
- Poetry and writing collection
- Personal calendar events (Gregorian calendar view)
- Six-season overview (rough Gregorian-month approximation)
- Live Nepal clock and a single sunrise-to-sunset curve with a moving current-time marker
- Optional, user-initiated GPS location, reverse-geocoded place name, GPS altitude/accuracy when supplied by the device, and current weather via Open-Meteo
- Expanded immutable per-post time-context snapshots: Nepal time, AD/BS date, weekday/week, Panchang fields and end times, rashis, lunar month, ayana, ghadi-pala, sunrise/sunset, season, coordinates, altitude/accuracy, temperature, feels-like temperature, humidity, wind and weather update time
- Timestamped local location history for each successful GPS fix and manual place change, including coordinates and later-enriched place/weather details; records are exportable with the local JSON backup
- Letterpad Studio with live preview, image, colours, page size, saved templates and print-to-PDF
- Memories with optional image and explicit geolocation permission
- Local JSON export/import
- Dark mode and basic settings
- PWA manifest and service worker shell caching

## Important limitations — read before using
This is a functional **local-first prototype**, not a deployed production service.
- Entries are stored in the browser's localStorage. They do not sync between devices or accounts.
- There is no server, user authentication, encrypted private storage, public publishing backend, cloud backup or multi-user access control.
- A "public" entry is only marked as intended for publication; it is not actually published to the internet.
- The calendar currently displays Gregorian dates. It does **not** claim BS conversion. A verified Bikram Sambat calendar dataset/library must be integrated and tested before displaying accurate BS dates.
- Season boundaries follow the traditional two-BS-month Nepali grouping; descriptive text is educational, not a local weather forecast.
- The time card requests GPS only after the user taps its location button. Sunrise/sunset use an approximate NOAA solar calculation for the returned coordinates; weather comes from Open-Meteo and place names from BigDataCloud reverse geocoding. These external services require an internet connection.
- Weather and reverse-geocoding requests send the chosen coordinates to Open-Meteo and BigDataCloud respectively. Do not enable location unless you are comfortable sharing it with those services.
- Time-card GPS is requested only after the user taps its GPS button. Every GPS button request is timestamped, including denied, failed or unsupported attempts; successful GPS fixes and each manual place change also store coordinates in local location history. GPS altitude/accuracy are stored only if the device/browser supplies them. A historical map-plotting screen is a planned follow-up, not included yet.
- Letterpad print-to-PDF uses the browser/device print dialog. Font rendering depends on installed/available fonts and internet access for Google Fonts.
- Photos are embedded in browser storage as data URLs and limited to 2 MB for memory images / 3 MB for letterpad artwork. Browser storage can be cleared by the operating system or user.

## Privacy and backup
Use Settings → Export regularly. Keep backup JSON files somewhere safe. Do not use this prototype to store highly sensitive personal information. Local browser storage is not equivalent to encrypted private storage.

## Next production milestones
1. Inspect and integrate the existing `~/Documents/kabijwe` project rather than replacing its backend blindly.
2. Keep storage strictly local-first; add local backup/restore validation and storage safeguards (no cloud sync or cloud-provider backups).
3. Integrate a verified BS/AD conversion dataset and festival data.
4. Implement authoritative Nepali season boundaries.
5. Add weather/maps APIs with protected server-side keys, caching and offline fallbacks.
6. Expand letterpad editor with movable layers, typography controls, crop/rotate, multi-page output and embedded Devanagari fonts.
7. Add automated tests, migrations, backup/restore and security review.

## Mobile check
Open the hosted HTTPS URL on your phone, then use the browser menu's **Add to Home Screen / Install app** option. To test from a computer on the same Wi-Fi, serve on `0.0.0.0` and open the computer's LAN IP from the phone; firewall rules may apply.


## Live Nepal time, date and Panchang (v8)

**Root causes of the missing date/Panchang in earlier builds**
1. Panchang depended on an unverified third-party endpoint (`astro.tantragurukul.org/v1/panchanga`). Its published terms require a Commercial plan for production use, and its response schema could not be verified, so the parser silently left every field as "—". It has been **removed**.
2. The service worker was cache-first for *every* GET, including API calls, so weather/date JSON could be served stale forever. It is now network-first, same-origin only, and never caches API responses (cache `kabijwe-shell-v8`).
3. The old sunrise code returned a time 24 h off in the Nepal morning (UTC-day wrap), breaking the sun marker and ghadi–pala. Replaced.
4. Diary entry dates used the UTC date (wrong before 05:45 Nepal time). Now Nepal time.

**Data sources**
| Item | Source | Notes |
|---|---|---|
| Tithi, paksha, nakshatra, pada, yoga, karana, rashis, lunar month, ayana, end times | `panchang.js` — local astronomical calculation (Meeus, *Astronomical Algorithms*; Lahiri ayanamsa) | Offline, no API key, no licence dependency. Not the official Panchang Nirnayak Samiti calendar. |
| Sunrise / sunset | `panchang.js` (Sun upper limb, −0°50′, sea level) | Uses the selected coordinates. |
| Ghadi–pala | local: 1 ghadi = 24 min, 1 pala = 24 s, counted from the most recent sunrise (before today's sunrise it continues from yesterday's) | |
| Bikram Sambat date | [Trisambat](https://trisambat.com/developers?lang=ne) month file `/api/v1/ad/{YYYY}/{MM}.json` (beta, attribution required) | Response is validated (month 1–12, day 1–32, BS year = AD+56/57), cached 30 days per month in localStorage, retried with timeout. If unavailable and not cached, a local sankranti-based **estimate** is shown, labelled "अनुमानित" (may be ±1 day). |
| Seasons | Traditional Nepali reckoning by BS month: वसन्त चैत–बैशाख, ग्रीष्म जेठ–असार, वर्षा साउन–भदौ, शरद असोज–कात्तिक, हेमन्त मंसिर–पुष, शिशिर माघ–फागुन | |
| Weather | Open-Meteo Forecast API | Current conditions, daily minimum/maximum, rain probability, wind direction/gusts, pressure, dew point, visibility and sunrise/sunset. |
| Air quality / UV | Open-Meteo Air Quality API | US AQI, PM2.5 and hourly UV; shown when the service provides data. |
| Place name (GPS only) | BigDataCloud free client-side reverse geocoding | No key; called only for the live GPS fix requested by the user. Locality, city and province; ward only if returned. |

**Location & privacy**: GPS is requested only when the user presses the GPS button. No background tracking. If denied, the previous location stays and a manual list of Nepali towns is available; the card always says whether the place is GPS, manual, or the Kathmandu default. The latest successful GPS fix or manual choice is remembered locally (`kabijwe.location`); there is no background tracking.

**Limitations (honest list)**
- Trisambat's live response could not be fetched from the build environment; the parser follows the schema used by the earlier working build (`days[].ad`, `days[].bs.{year,month,day}`) and is covered by a mocked test only. Verify on your phone once online.
- The engine's tithi/nakshatra end times matched printed drik panchang values within ~1–3 minutes in tests; Nepal's official calendar can differ by a few minutes or in leap-month handling. Do not use it for religious timing decisions without checking the official Panchang.
- संवत्सर is not shown (no verified source). Adhika masa is not detected.
- Sunrise ignores elevation (hills sunrise earlier).
- Run the app over `http://localhost` or HTTPS for service worker and GPS.

Tests: `node tests/engine.test.js`, `node tests/ui.test.js`, `node tests/sky.test.js` (needs Playwright). See `TEST_REPORT.md`.

## डायरी Letterhead र समयको अनुभूति snapshot

हरेक डायरी/कविता पोस्ट सुरक्षित गर्दा त्यसबेलाको context object पोस्टमै snapshot का रूपमा राखिन्छ। डायरी सूची, गृहपृष्ठका हालका पोस्ट र कविता सूचीबाट पोस्ट खोल्दा Letterhead पढ्ने दृश्य खुल्छ; त्यसमा लेख, हस्ताक्षर र उपलब्ध समय/पञ्चाङ्ग/स्थान/मौसम विवरण देखिन्छ। Print/PDF पनि यही पोस्ट Letterhead बाट गर्न सकिन्छ। पुराना पोस्टमा पहिले सुरक्षित भएका सीमित विवरण मात्र देखिन्छन्; पुरानो डेटा अनुमान गरेर भरिँदैन।

Snapshot मा नेपाल समय, AD/BS मिति, बार/हप्ता, तिथि/पक्ष/समाप्ति, नक्षत्र/पाद/समाप्ति, योग/करण, चन्द्र/सूर्य राशि, चन्द्रमास, अयन, घडी-पला, सूर्योदय/सूर्यास्त, ऋतु, स्थानको नाम/स्रोत/निर्देशाङ्क, GPS altitude/accuracy (उपलब्ध भएमा), तापक्रम, महसुस हुने तापक्रम, मौसम अवस्था, आर्द्रता, हावाको गति र मौसम अद्यावधिक समय समावेश हुन्छन्। उपलब्ध नभएका मानहरू खाली वा स्पष्ट रूपमा अनुपलब्ध देखाइन्छन्।

### स्थान इतिहास

हरेक सफल GPS fix र हातले छानेको स्थान परिवर्तनलाई छुट्टै timestamp, latitude/longitude, स्रोत, उपलब्ध altitude/accuracy सहित स्थानीय `locationHistory` मा राखिन्छ। reverse-geocoding वा मौसम पछि आएमा सोही location record मा विवरण थपिन्छ; event को मूल timestamp जस्ताको तस्तै रहन्छ। इतिहास JSON export मा समावेश हुन्छ। भविष्यको चरणमा यही रेकर्डहरूलाई नक्सामा plot गर्ने UI थपिनेछ। GPS ले altitude नदिएमा मान अनुमान गरिँदैन।

### API स्रोतहरू
- **Bikram Sambat + तिथि**: [Trisambat](https://trisambat.com) (`/api/v1/ad/{year}/{month}.json`) — attribution आवश्यक, beta feed।
- **विस्तृत पञ्चाङ्ग** (तिथि, नक्षत्र, योग, करण, राशि): `panchang.js` को स्थानीय खगोलीय गणना।
- **मौसम**: Open-Meteo
- **स्थान नाम**: BigDataCloud free client-side reverse geocoding (only for a fresh GPS fix after the user presses the GPS button; no API key).
- **सूर्योदय/सूर्यास्त**: `panchang.js` (छानिएको स्थानको निर्देशाङ्कबाट)।

Production मा API licensing जाँच गर्नुहोस्।


## Local HTTPS for phone GPS (LAN only)

The repository includes `https-local.sh` and `https_server.py`. On Kali/Linux, install `mkcert` and `libnss3-tools` first, then run:

```bash
cd ~/Projects/PersonalDiary
bash https-local.sh
```

The helper detects the current LAN IPv4 address, creates a local certificate for localhost and that LAN IP, and binds the HTTPS server only to the detected LAN interface at `https://<LAN-IP>:8443`. Certificates and private keys are kept in the ignored `.certs/` folder and must never be committed or shared.

For phone GPS, the phone must trust the local mkcert root certificate. Find it with `mkcert -CAROOT` (file `rootCA.pem`), transfer that public root certificate to the phone over USB, then install it as a CA certificate (Firefox desktop: Settings → Privacy & Security → Certificates → View Certificates → Authorities → Import; Android: Settings → Security → Encryption & credentials → Install a certificate → CA certificate; iOS: install the downloaded profile and enable full trust under Certificate Trust Settings). Browser menus differ by device. If the LAN IP changes, stop the server and rerun the helper to regenerate the certificate. Keep the server on a trusted private Wi-Fi network.

This HTTPS helper is for local LAN use; it does not publish the diary or expose a cloud backend. A self-signed certificate that the phone does not trust will still cause browser warnings and may block geolocation.

## साथीहरू र PostgreSQL (server.py)

साथी खोज्ने/थप्ने, साथी कोड र इमेलबाट पासवर्ड रिसेट `server.py` ले चलाउँछ। यसले PostgreSQL मा डाटा राख्छ। कुनै pip प्याकेज चाहिँदैन।

### Termux मा पहिलो पटक (एक पटक मात्र)
```bash
pkg install postgresql
mkdir -p $PREFIX/var/lib/postgresql
initdb $PREFIX/var/lib/postgresql
pg_ctl -D $PREFIX/var/lib/postgresql start
createdb merodiary
```

### हरेक पटक चलाउँदा
```bash
sh naya.sh      # नयाँ संस्करण ल्याउने + PostgreSQL + सर्भर, एकै पटक (test: sh naya.sh test)
pg_ctl -D $PREFIX/var/lib/postgresql start   # PostgreSQL बन्द भए
cd ~/kabijwe
python server.py                             # http://localhost:8080
```
`python -m http.server` होइन, `python server.py` चलाउनुहोस्। नत्र साथी पेजले "सर्भर चलेको छैन" भन्छ।

### इमेलबाट पासवर्ड रिसेट (Gmail)
1. Google खातामा 2-Step Verification खोल्नुहोस्, अनि https://myaccount.google.com/apppasswords मा App Password बनाउनुहोस्।
2. `server_config.example.json` लाई `server_config.json` नाममा कपी गरी आफ्नो Gmail र App Password राख्नुहोस्। यो फाइल git मा जाँदैन।
3. सेट नगरेसम्म रिसेट कोड `server.py` चलेको Termux स्क्रिनमै देखिन्छ।

### DBeaver बाट डाटा हेर्ने (laptop)
फोनको `$PREFIX/var/lib/postgresql/postgresql.conf` मा `listen_addresses = '*'` र `pg_hba.conf` मा
`host all all 192.168.0.0/16 scram-sha-256` थप्नुहोस्, पासवर्ड राख्नुहोस्:
`psql merodiary -c "ALTER USER $(whoami) PASSWORD 'राम्रो-पासवर्ड'"`, PostgreSQL restart गर्नुहोस्।
DBeaver → New Connection → PostgreSQL → Host: फोनको WiFi IP, Port 5432, Database `merodiary`।
त्यसपछि `server_config.json` मा `MERO_DB_PASSWORD` पनि राख्नुहोस्।

### टेबलहरू
`users` (नाम, इमेल, साथी कोड KBJ-XXXXXX, पासवर्ड hash) · `sessions` · `password_resets` · `friendships` (pending/accepted) · `shared_posts` (“साथीहरू”/“सार्वजनिक” पानाको शब्द मात्र — तस्बिर/भिडियो र निजी पाना फोनमै रहन्छन्)।

### साथीहरू जहाँबाट पनि जोडिन (निःशुल्क, खाता नचाहिने)
फोनको सर्भरलाई इन्टरनेटमा HTTPS लिङ्क दिन Cloudflare Tunnel:
```bash
pkg install cloudflared
python server.py            # एउटा Termux session मा
cloudflared tunnel --url http://localhost:8080    # अर्को session मा
```
`https://…trycloudflare.com` जस्तो लिङ्क आउँछ। साथीहरूले त्यही खोल्छन्; HTTPS भएकाले उनीहरूको फोनमा पनि क्यामेरा, माइक र GPS चल्छ।
यो लिङ्क हरेक पटक फेरिन्छ र तपाईंको फोन/सर्भर चालू हुँदा मात्र चल्छ। स्थायी नाम चाहिए Cloudflare मा निःशुल्क खाता बनाएर named tunnel प्रयोग गर्नुहोस्।

### Database अनलाइन राख्न (Supabase / Neon, निःशुल्क)
Supabase वा Neon मा project बनाएर Connection details बाट `server_config.json` मा राख्नुहोस्:
`MERO_DB_HOST`, `MERO_DB_PORT`, `MERO_DB_USER`, `MERO_DB_PASSWORD`, `MERO_DB_NAME` र `"MERO_DB_SSL": true`।
अरू केही बदल्नु पर्दैन — `server.py` ले टेबल आफैँ बनाउँछ। तस्बिर/भिडियो भने `uploads/` फोल्डरमा सर्भर चलेकै ठाउँमा रहन्छन्।

### नयाँ टेबलहरू
`post_audience` (छानिएका साथी) · `post_media` (सेयर गरिएका तस्बिर/भिडियो/आवाज, फाइल `uploads/` मा) · `reactions` (मन पर्‍यो) · `comments` · `backups` (फोनमै encrypt गरिएको डायरी; सर्भरले पढ्न सक्दैन)।

### फोन खुल्नासाथ सर्भर आफैँ चलाउन (Termux:Boot)
F-Droid बाट **Termux:Boot** एप install गरी एकपटक खोल्नुहोस्, अनि:
```bash
mkdir -p ~/.termux/boot
cp ~/kabijwe/termux-boot-start.sh ~/.termux/boot/mero-diary.sh
chmod +x ~/.termux/boot/mero-diary.sh
```
अबदेखि फोन restart हुँदा PostgreSQL र `server.py` आफैँ सुरु हुन्छन् (लग: `~/kabijwe/server.log`)।
एपबाट आएका error हरू `~/kabijwe/logs/client-errors.log` मा बस्छन्।

## यात्रा: एप बन्द हुँदा पनि GPS रेकर्ड (Termux:API)

Browser ले एप पृष्ठभूमिमा जाँदा GPS रोक्छ। त्यसैले यात्रा चलिरहेको बेला `server.py` आफैँले
Termux:API को `termux-location` बाट तोकेको समयमा (पूर्वनिर्धारित १ घण्टा) ठाउँ र open-meteo बाट मौसम सुरक्षित गर्छ;
एप खोल्दा ती बिन्दु "मेरा पाइलाहरू" मा आफैँ थपिन्छन्।

एक पटक मात्र:
1. F-Droid वा GitHub बाट **Termux:API** एप install गर्नुहोस् (Termux जहाँबाट लिनुभएको त्यहीँबाट)।
2. Termux मा: `pkg install termux-api`
3. Android Settings → Apps → Termux:API → Permissions → Location → **Allow all the time**
4. Settings → Battery → Termux र Termux:API → **Unrestricted** (नत्र फोनले बीचमा रोक्न सक्छ)

त्यसपछि एपमा "मेरा पाइलाहरू → ＋ यात्रा सुरु" मा "एप बन्द हुँदा पनि रेकर्ड" छानेर सुरु गर्नुहोस्।
यात्रा चल्दा Termux मा "Mero Diary यात्रा" सूचना देखिन्छ र `termux-wake-lock` ले फोन सुत्दा पनि server चलिरहन्छ।
यो सुविधा यही फोन (127.0.0.1) बाट मात्र चल्छ।

## SMS बाट आम्दानी/खर्च (Termux:API)

खर्च पेजको "SMS बाट आम्दानी / खर्च" ले बैंक, eSewa, Khalti आदिका "debited / credited" SMS पढेर कारोबार देखाउँछ।

```
pkg install termux-api          # साथमा Termux:API एप पनि install गर्नुहोस्, SMS अनुमति Allow
python server.py
```

- छानेका पठाउनेका SMS मात्र पढिन्छ; OTP/code भएका SMS हटाइन्छ; पूरा SMS सर्भरबाहिर जाँदैन (रकम, प्रकार, मिति, पठाउने, छोटो विवरण मात्र)।
- यही फोन (localhost) बाट, वा WiFi बाट भए मालिकको अनलाइन खाताले लगइन गरेर मात्र। मालिक = `MERO_OWNER_EMAIL` (वा `server_config.json` मा `"MERO_OWNER_EMAIL"`); नराखे पहिलो खाता।
- सुरुमा हरेक कारोबार जाँचेर थपिन्छ; एउटै SMS दोहोरिँदैन।

## Admin dashboard (सर्भर चल्ने फोनमा मात्र)

```
python server.py admin      # पहिलो पटक: admin पासवर्ड राख्ने (बिर्से फेरि यही)
python server.py            # अनि यही फोनको browser मा  http://localhost:8080/admin
```

- कति जनाले चलाए, प्रयोगकर्ता खोज्ने / रोक्ने / मेटाउने, नयाँ खाता खुला वा बन्द, सबैलाई सूचना, सर्भरको अवस्था र डाटाबेसको प्रति।
- WiFi वा लिङ्कबाट आउनेलाई यो पाना भेटिँदैन (404)। कसैले के लेख्यो, admin लाई पनि देखिँदैन; संख्या र साइज मात्र।
- डाटाबेसको प्रति `backups/` मा बस्छ। फिर्ता ल्याउन, खाली डाटाबेसमा: `pg_restore -d merodiary backups/mero-….dump`

## अरूलाई पनि चलाउन दिने (फोनको IP मा)

`python server.py` चलाउँदा दुई ठेगाना देखिन्छ:
- `http://localhost:8080` — आफ्नै फोनमा
- `https://<फोनको-IP>:8443` — उही WiFi वा तपाईंको फोनको hotspot मा जोडिएका अरूका लागि

Browser ले GPS, क्यामेरा र "Install app" HTTPS मा मात्र दिन्छ, त्यसैले अरूका लागि HTTPS ठेगाना दिनुहोस्।
पहिलो पटक मात्र: `pkg install openssl-tool` (प्रमाणपत्र आफैँ बन्छ, `~/.merodiary/` मा रहन्छ)।
खोल्दा "सुरक्षित छैन" देखिन्छ → Advanced → Proceed (आफ्नै फोनको प्रमाणपत्र भएकाले)।
हरेक व्यक्तिको डायरी उसकै फोनमा रहन्छ; साथी, च्याट र साझा पाना सर्भरमार्फत चल्छन्।
यात्रा रेकर्ड (`/api/track`) भने तपाईंको फोनबाट मात्र चल्छ। HTTPS बन्द गर्न: `MERO_HTTPS=0 python server.py`

## केन्द्रीय डाटाबेस र sync (फोन + PC + अरू browser)

डायरीका पाना, खर्च, रिमाइन्डर, पाइला आदि PostgreSQL को `diary_items` तालिकामा बस्छन् (DBeaver मा सिधै हेर्न मिल्छ)।
उही अनलाइन खाताले जुनसुकै डिभाइसबाट खोल्दा सबै उही देखिन्छ। सेटिङ → डाटा → **केन्द्रीय डाटाबेस sync**।

एउटै डाटाबेस सबैका लागि (PC मा राख्ने):

```bash
# PC: PostgreSQL लाई आफ्नै WiFi बाट जोडिन दिने (एकपटक); 192.168.1.0/24 को सट्टा आफ्नो नेटवर्क
sudo sed -i "s/^#\?listen_addresses.*/listen_addresses = '*'/" /etc/postgresql/*/main/postgresql.conf
echo "host merodiary <db-user> 192.168.1.0/24 scram-sha-256" | sudo tee -a /etc/postgresql/*/main/pg_hba.conf
sudo service postgresql restart
```

फोन (Termux) को `server_config.json` (git मा जाँदैन) मा PC को IP, प्रयोगकर्ता र पासवर्ड राख्नुहोस्:
`{"MERO_DB_HOST": "<PC-IP>", "MERO_DB_USER": "<db-user>", "MERO_DB_PASSWORD": "<db-password>"}`
त्यसपछि `python server.py` ले `PostgreSQL: <db-user>@<PC-IP>:5432/merodiary` देखाउनुपर्छ।

## स्वतः लेख्ने AI (ऐच्छिक)

"✦ स्वतः लेख" प्यानलको **AI ले लेख्नुहोस्** बटनले आजका तथ्य (पञ्चाङ्ग, मौसम, ठाउँ, हिसाब, यात्रा, काम) र तपाईंको मस्यौदाबाट १००–४०० शब्दको पाना र #ट्याग बनाउँछ।

1. https://console.anthropic.com मा API key बनाउनुहोस् (प्रयोगअनुसार शुल्क लाग्छ)।
2. `server_config.json` (git मा जाँदैन) मा राख्नुहोस्:
   ```json
   "ANTHROPIC_API_KEY": "<तपाईंको key>",
   "MERO_AI_MODEL": "claude-haiku-5-5"
   ```
3. `python server.py` फेरि चलाउनुहोस्।

Key नराखे पनि एप चल्छ; AI बिनाको "पूरा दिनको विवरण (लामो)" ढाँचा र स्वतः #ट्याग सधैँ काम गर्छन्। AI यही फोन (localhost) वा लगइन भएको खाताबाट मात्र चल्छ।

## Admin बाट Gmail, Google Drive र computer को अवस्था
- **सेटिङ → पासवर्ड कोडको Gmail**: Gmail र १६ अक्षरको app password। राख्नुअघि आफैँलाई एउटा जाँचको इमेल पठाएर हेर्छ।
- **ब्याकअप → Google Drive**: आफ्नै Google OAuth client (Desktop app) बाट, `drive.file` अनुमति मात्र। डाटाबेस र `uploads/` एउटै `.enc` file मा (openssl AES-256, PBKDF2)। हरेक रात ३ बजेपछि, पछिल्ला १४ वटा।
- फर्काउने: `sudo bash kali/restore.sh FILE.enc` (साँचो admin को ब्याकअप पानामा देखिन्छ, computer भन्दा बाहिर राख्नुहोस्)।
- गोप्य कुरा `/var/lib/merodiary/.merodiary-secrets.json` मा मात्र बस्छन्, डाटाबेस र ब्याकअपमा जाँदैनन्।
- **काम**: के तयार छ, के बाँकी छ। Computer ले जान्न सक्ने कुरा आफैँ जाँच्छ, बाँकी tick गर्ने। समस्या भए वा हरेक शनिबार Gmail मा चिठी पठाउन सक्छ। **Ctrl+K** ले पाना, मान्छे र काम खोज्छ।
- **सर्भर**: processor, memory, disk, तापक्रम, battery, internet (`mero_ops.py`), हरेक ५ सेकेन्डमा।

## बैंकको SMS बाट खर्च
साधारण एपमा SMS अनुमति छैन, त्यसैले Play Protect ले SMS कै कारण रोक्दैन: Messages → Share → Mero Diary, वा copy गरेर टाँस्ने, वा “SMS Backup & Restore” को `.xml` (`sms-read.js`)। `sms` संस्करणले मात्र inbox आफैँ पढ्छ: एक पटक अनुमति दिएपछि बैंक र वालेटका सबै SMS बाट खर्च लेख्छ, पक्का नभएको सोध्छ, वालेटमा सारेको पैसा खर्च गन्दैन। आफ्नै फोनमा केबलबाट राख्न: `bash kali/phone.sh`।

## Kali मा live सर्भर

```bash
git clone https://github.com/kabijwe/PersonalDiary-.git /tmp/md && sudo bash /tmp/md/kali/setup.sh
sudo bash /opt/merodiary/kali/admin.sh     # admin को पासवर्ड
sudo bash /opt/merodiary/kali/link.sh      # सधैँ उही रहने HTTPS लिङ्क (Tailscale Funnel); बन्द: link.sh off
```

आफ्नै प्रयोगकर्ता, आफ्नै डाटाबेस (`merodiary_live`) र `/opt/merodiary`। `main` मा आएको नयाँ ३ मिनेटभित्र आफैँ चल्छ; नउठे पुरानै फर्किन्छ।
रोक्न: `sudo touch /etc/merodiary.hold`। हेर्न: `journalctl -u merodiary -u merodiary-update -n 50`। हरेक रात २:३० मा `backups/` मा प्रति (पछिल्ला १४)।

### नयाँ संस्करण

`main` मा push भएपछि GitHub ले APK बनाएर Releases मा आफैँ राख्छ (owner को key भएमा)। एपले १२ घण्टामा एक पटक हेर्छ र सोधेर अपडेट ल्याउँछ; फोनले install गर्नुअघि सोध्छ। Google Play को AAB (`play` flavor) मा यो हुँदैन।

### एपलाई सर्भरसँग जोड्ने

`server.json` मा सर्भरको HTTPS ठेगाना राखे (`{ "url": "https://…" }`) Android एप र GitHub को पाना दुवै त्यही सर्भरसँग जोडिन्छन्, नयाँ APK चाहिँदैन। खाली राखे अनलाइन कुरा देखिँदैन। एउटा फोनमा मात्र जाँच्न: सेटिङ → खाता र सुरक्षा → सर्भर। अनलाइन खाता मान्छेले “खाता बनाउने” थिचेपछि मात्र बन्छ, सिंक सुरुमा बन्द हुन्छ।
