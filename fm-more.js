/* Mero Diary · what stands around the radio: the 77 districts and what lies near, stations of the world, podcasts, how long one has listened, and what friends listen to now.
   The list of stations comes from radio-browser.info, podcasts from Apple's public podcast search; the hours listened stay on this phone. */
(() => {
  "use strict";
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  /* province | then each district: name, नाम, where its main town stands, and other names a station may go by */
  const PROV = [["कोशी", "Koshi"], ["मधेश", "Madhesh"], ["बागमती", "Bagmati"], ["गण्डकी", "Gandaki"], ["लुम्बिनी", "Lumbini"], ["कर्णाली", "Karnali"], ["सुदूरपश्चिम", "Sudurpashchim"]];
  const DIST = `1Taplejung|ताप्लेजुङ|27.35|87.67|
1Panchthar|पाँचथर|27.15|87.77|phidim
1Ilam|इलाम|26.91|87.93|
1Jhapa|झापा|26.57|88.08|damak,birtamod,bhadrapur,mechi
1Sankhuwasabha|सङ्खुवासभा|27.37|87.21|khandbari
1Tehrathum|तेह्रथुम|27.13|87.56|myanglung,terhathum
1Bhojpur|भोजपुर|27.17|87.05|
1Dhankuta|धनकुटा|26.98|87.35|
1Sunsari|सुनसरी|26.66|87.27|dharan,itahari,inaruwa
1Morang|मोरङ|26.46|87.28|biratnagar,urlabari
1Solukhumbu|सोलुखुम्बु|27.50|86.58|salleri,lukla
1Khotang|खोटाङ|27.20|86.79|diktel
1Okhaldhunga|ओखलढुङ्गा|27.32|86.50|
1Udayapur|उदयपुर|26.79|86.70|gaighat,triyuga
2Saptari|सप्तरी|26.54|86.75|rajbiraj
2Siraha|सिराहा|26.72|86.45|lahan
2Dhanusha|धनुषा|26.73|85.93|janakpur,dhanusa,mithila
2Mahottari|महोत्तरी|26.65|85.80|jaleshwar,bardibas
2Sarlahi|सर्लाही|26.86|85.56|malangwa,lalbandi
2Rautahat|रौतहट|26.77|85.28|gaur,chandrapur
2Bara|बारा|27.03|85.00|kalaiya,simara
2Parsa|पर्सा|27.01|84.88|birgunj,birganj
3Kathmandu|काठमाडौँ|27.71|85.32|kantipur,kirtipur
3Lalitpur|ललितपुर|27.66|85.32|patan
3Bhaktapur|भक्तपुर|27.67|85.43|
3Kavrepalanchok|काभ्रेपलाञ्चोक|27.62|85.55|kavre,banepa,dhulikhel,panauti
3Sindhupalchok|सिन्धुपाल्चोक|27.78|85.71|chautara,melamchi
3Dolakha|दोलखा|27.67|86.04|charikot,jiri,kalinchowk
3Ramechhap|रामेछाप|27.40|86.07|manthali
3Sindhuli|सिन्धुली|27.21|85.91|
3Makwanpur|मकवानपुर|27.43|85.03|hetauda,makawanpur
3Chitwan|चितवन|27.68|84.43|bharatpur,narayangarh,narayangadh,ratnanagar
3Dhading|धादिङ|27.90|84.90|
3Nuwakot|नुवाकोट|27.91|85.16|bidur,trishuli
3Rasuwa|रसुवा|28.11|85.30|dhunche,langtang
4Gorkha|गोरखा|28.00|84.63|
4Lamjung|लमजुङ|28.23|84.38|besisahar
4Tanahun|तनहुँ|27.97|84.27|damauli,tanahu,bandipur
4Syangja|स्याङ्जा|28.09|83.87|waling,putalibazar
4Kaski|कास्की|28.21|83.99|pokhara
4Manang|मनाङ|28.55|84.24|chame
4Mustang|मुस्ताङ|28.78|83.72|jomsom
4Myagdi|म्याग्दी|28.34|83.57|beni
4Parbat|पर्वत|28.22|83.68|kusma
4Baglung|बागलुङ|28.27|83.59|
4Nawalpur|नवलपुर|27.65|84.12|kawasoti,nawalparasi east
5Parasi|परासी|27.53|83.67|ramgram,nawalparasi
5Rupandehi|रुपन्देही|27.65|83.45|butwal,bhairahawa,siddharthanagar,lumbini,tilottama
5Kapilvastu|कपिलवस्तु|27.55|83.05|taulihawa,kapilbastu
5Palpa|पाल्पा|27.87|83.55|tansen
5Arghakhanchi|अर्घाखाँची|27.97|83.13|sandhikharka
5Gulmi|गुल्मी|28.07|83.25|tamghas,resunga
5Pyuthan|प्युठान|28.10|82.85|
5Rolpa|रोल्पा|28.30|82.63|liwang,libang
5Rukum East|रुकुम पूर्व|28.62|82.62|rukumkot
5Dang|दाङ|28.04|82.48|ghorahi,tulsipur,lamahi
5Banke|बाँके|28.05|81.62|nepalgunj,kohalpur,nepalganj
5Bardiya|बर्दिया|28.20|81.34|gulariya,rajapur
6Rukum West|रुकुम पश्चिम|28.63|82.40|musikot,rukum,chaurjahari
6Salyan|सल्यान|28.38|82.16|
6Surkhet|सुर्खेत|28.60|81.62|birendranagar
6Dailekh|दैलेख|28.84|81.71|
6Jajarkot|जाजरकोट|28.70|82.19|khalanga
6Dolpa|डोल्पा|28.98|82.90|dunai
6Jumla|जुम्ला|29.27|82.18|
6Kalikot|कालिकोट|29.14|81.62|manma
6Mugu|मुगु|29.55|82.16|gamgadhi,rara
6Humla|हुम्ला|29.97|81.83|simikot
7Bajura|बाजुरा|29.45|81.48|martadi
7Bajhang|बझाङ|29.55|81.20|chainpur
7Achham|अछाम|29.14|81.30|mangalsen,ramaroshan
7Doti|डोटी|29.26|80.94|dipayal,silgadhi
7Kailali|कैलाली|28.70|80.59|dhangadhi,tikapur,dhangadi
7Kanchanpur|कञ्चनपुर|28.96|80.18|mahendranagar,bhimdatta
7Dadeldhura|डडेल्धुरा|29.30|80.58|
7Baitadi|बैतडी|29.52|80.47|
7Darchula|दार्चुला|29.85|80.54|`.split("\n").map(l => { const [e, n, la, lo, a] = l.slice(1).split("|"), w = [e, n, ...a.split(",").filter(Boolean)].map(x => x.toLowerCase()); return { p: +l[0] - 1, e, n, la: +la, lo: +lo, w }; });
  /* Stations of the far west that the free list often lacks. Each gives its own public stream; these links were read from the radio pages of ratopati.com (January 2027).
     id | name | नाम | number ×10 | town | where | stream */
  const WEST = `kanchanpur|Radio Kanchanpur|रेडियो कञ्चनपुर|902|Mahendranagar, Kanchanpur|28.964|80.18|https://live.itech.host:8299/stream
shuklaphanta|Shuklaphanta FM|शुक्लाफाँटा एफएम|994|Mahendranagar, Kanchanpur|28.964|80.18|https://streaming.webhostnepal.com/8010/stream
dhangadhi|Radio Dhangadhi|रेडियो धनगढी|905|Dhangadhi, Kailali|28.685|80.622|https://astream.nepalipatro.com.np:8233/;
namaste|Radio Namaste Kailali|रेडियो नमस्ते कैलाली|965|Tikapur, Kailali|28.52|81.12|https://live.itech.host:8343/stream
tikapur|Tikapur FM|टीकापुर एफएम|1010|Tikapur, Kailali|28.52|81.12|https://live.itech.host:9519/live
amargadhi|Radio Amargadhi|रेडियो अमरगढी|974|Amargadhi, Dadeldhura|29.302|80.589|https://live.itech.host:8927/stream
sudurawaj|Radio Sudur Awaj|रेडियो सुदूर आवाज|950|Amargadhi, Dadeldhura|29.302|80.589|https://live.itech.host:8639/stream
doti|Radio Doti|रेडियो डोटी|985|Dipayal, Doti|29.266|80.94|https://live.itech.host:4735/stream
paurakhi|Radio Paurakhi|रेडियो पौरखी|904|Martadi, Bajura|29.45|81.48|https://live.itech.host:8903/stream
jayaprithvi|Jayaprithvi FM|जयपृथ्वी एफएम|963|Chainpur, Bajhang|29.55|81.2|https://streaming.softnep.net:10824/;stream.nsv&type=mp3
saipal|Saipal FM|साइपाल एफएम|1006|Chainpur, Bajhang|29.55|81.2|https://streaming.softnep.net:10915/;stream.nsv&type=mp3
darchula|Radio Darchula FM|रेडियो दार्चुला एफएम|900|Mahakali, Darchula|29.85|80.54|https://streaming.softnep.net:10951/;stream.nsv&type=mp3
sarathi|Radio Sarathi Darchula|रेडियो सारथी दार्चुला|926|Darchula|29.85|80.54|https://live.itech.host:1475/live`.split("\n").map(l => { const [id, e, n, f, p, la, lo, u] = l.split("|"); return { id: "w-" + id, n: `${e} ${(f / 10).toFixed(1)} FM`, u, s: 1, f: +f, p, g: "nepali", h: 0, t: n + " sudurpashchim far west", c: "Nepal", la: +la, lo: +lo }; });
  // those the list does not have yet: neither the same stream nor the same number from the same district
  const west = list => { const at = u => { try { const x = new URL(u); return x.host + (x.port ? "" : x.pathname); } catch { return u; } }, have = new Set(list.filter(s => s.s).map(s => at(s.u))), num = new Set(list.filter(s => s.s && s.f).map(s => s.f + (district(s)?.e || ""))); return WEST.filter(s => !have.has(at(s.u)) && !num.has(s.f + district(s).e)); };
  const km = (a, b) => { const r = Math.PI / 180, x = (b.la - a.la) * r, y = (b.lo - a.lo) * r, h = Math.sin(x / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(y / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  // the district a station belongs to: said in its own words first, then by the place it gives
  const memo = new Map();
  function district(s) {
    if (memo.has(s.id + s.n)) return memo.get(s.id + s.n); const t = " " + [s.n, s.p, s.t].join(" ").toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, " ") + " "; let d = null, best = 0; for (const x of DIST) for (const w of x.w) if (w.length > best && t.includes(" " + w + " ")) { d = x; best = w.length; }
    if (!d && Number.isFinite(s.la)) { const c = DIST.map(x => [km(s, x), x]).sort((a, b) => a[0] - b[0])[0]; if (c[0] < 45) d = c[1]; } memo.set(s.id + s.n, d); return d;
  }
  const away = (s, me) => { const d = Number.isFinite(s.la) ? s : district(s); return d ? km(me, d) : null; };

  /* ── how long one has listened ── */
  const LOG = "mero.fm.log", day = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  function add(k, id, n, sec, ears = 0, d = day()) { if (!(sec > 0)) return; const l = read(LOG, []), o = l.find(x => x.k === k && x.id === id && x.d === d); if (o) { o.s += sec; o.t = Date.now(); o.n = n || o.n; o.x = Math.max(o.x || 0, ears); } else l.unshift({ k, id, n, s: sec, d, t: Date.now(), x: ears }); l.sort((a, b) => (a.d < b.d) - (a.d > b.d) || b.t - a.t); keep(LOG, l.slice(0, 500)); }
  const span = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return m < 1 ? T("१ मिनेटभन्दा कम", "under a minute") : h ? T(`${np(h)} घण्टा${m % 60 ? " " + np(m % 60) + " मिनेट" : ""}`, `${h} h${m % 60 ? " " + m % 60 + " min" : ""}`) : T(`${np(m)} मिनेट`, `${m} min`); };
  function sums() { const l = read(LOG, []).filter(x => x.k !== "air"), a = day(), w = day(Date.now() - 6 * 864e5), t = f => l.filter(f).reduce((s, x) => s + x.s, 0); return { today: t(x => x.d === a), week: t(x => x.d >= w), all: read(LOG, []) }; }

  /* ── podcasts: Apple's public search; the episodes come straight from whoever makes them ── */
  const get = async (u, ms = 12000) => { const c = new AbortController(), w = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal, credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(w); } }, safe = u => /^https:\/\//i.test(u || "") ? u : "";
  const shows = async q => ((await get("https://itunes.apple.com/search?media=podcast&entity=podcast&limit=30&term=" + encodeURIComponent(q))).results || []).filter(x => x.collectionId).map(x => ({ id: x.collectionId, n: String(x.collectionName || "").slice(0, 90), a: String(x.artistName || "").slice(0, 60), i: safe(x.artworkUrl100), c: x.trackCount || 0 }));
  const episodes = async id => ((await get(`https://itunes.apple.com/lookup?id=${+id}&entity=podcastEpisode&limit=80`)).results || []).filter(x => x.wrapperType === "podcastEpisode").map(x => ({ id: "p" + x.trackId, n: String(x.trackName || "").slice(0, 140), u: safe(String(x.episodeUrl || "").replace(/^http:/i, "https:")), len: Math.round((x.trackTimeMillis || 0) / 1000), at: Date.parse(x.releaseDate) || 0, pod: String(x.collectionName || "").slice(0, 90), f: 0, p: "" })).filter(x => x.u);
  window.MeroFmMore = { west, WEST, PROV, DIST, district, away, km, add, sums, span, day, shows, episodes, get, LOG };
})();
