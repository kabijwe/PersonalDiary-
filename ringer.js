/* Mero Diary · अलार्म र ध्वनि: a reminder that rings, with a ringtone made here or a sound of one's own, and a soft bell every hour.
   In the app the phone itself keeps the times (Bell.java), so it rings with the diary closed; in a browser it rings while the diary is open.
   What is chosen belongs to this phone (localStorage mero.ring); only "rings or not" and the tone of one reminder lie with the reminder. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, N = () => window.MeroNative?.call, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = (s = "") => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const KEY = "mero.ring", RATE = 22050, LONG = 40, get = () => { let c = {}; try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} return { mode: "ring", tone: "ghanti", soft: "tuuu", buzz: true, own: "", phone: "", ...c, hour: { on: false, from: 7, to: 21, every: 1, tone: "ting", text: "", ...c.hour } }; };
  const put = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} sync(); badge(); };

  /* ── ringtones, each worked out from notes written here ── */
  const note = (k, oct = 0) => 440 * 2 ** ((k - 9) / 12 + oct);
  const VOICE = {
    bell: (t, f) => (Math.sin(f * t) + .55 * Math.sin(f * 2.76 * t) * Math.exp(-t * 3) + .3 * Math.sin(f * 5.4 * t) * Math.exp(-t * 7)) * Math.exp(-t * 2.1) * .5,
    flute: (t, f, d) => { const a = Math.min(1, t / .07) * Math.min(1, Math.max(0, d - t) / .12); return a * (Math.sin(f * t + .5 * Math.sin(33 * t) * Math.min(1, t * 2)) + .18 * Math.sin(2 * f * t) + .05 * Math.sin(3 * f * t)) * .5; },
    pluck: (t, f) => (Math.sin(f * t) + .5 * Math.sin(2 * f * t) + .28 * Math.sin(3 * f * t) + .14 * Math.sin(4 * f * t)) * Math.exp(-t * 4.2) * .5,
    drum: (t, f) => Math.sin(f * t + 9 * (1 - Math.exp(-t * 26))) * Math.exp(-t * 9) * .9,
    bird: (t, f, d) => { const k = t / d; return k > 1 ? 0 : Math.sin(f * t + 260 * d * .16 * Math.sin(Math.PI * k * 3)) * Math.sin(Math.PI * k) * .4; },
    beep: (t, f, d) => t > d ? 0 : Math.tanh(3 * Math.sin(f * t)) * Math.min(1, t / .004, (d - t) / .004) * .42
  };
  // name, words, length of one round in seconds, [when, voice, note, octave, how long]
  const TONES = [
    ["ghanti", "घण्टी", "Bells", 4.8, [[0, "bell", 0, 0], [.45, "bell", 4, 0], [.9, "bell", 7, 0], [1.35, "bell", 12, 0], [2.4, "bell", 7, 0], [2.85, "bell", 4, 0], [3.3, "bell", 9, 0]]],
    ["bansuri", "बाँसुरी", "Flute", 6.4, [[0, "flute", 7, 0, .8], [.8, "flute", 9, 0, .4], [1.2, "flute", 12, 0, 1.1], [2.5, "flute", 9, 0, .4], [2.9, "flute", 7, 0, .4], [3.3, "flute", 4, 0, .8], [4.1, "flute", 2, 0, .4], [4.5, "flute", 4, 0, 1.3]]],
    ["tar", "तार", "Strings", 4.2, [0, 7, 12, 16, 12, 7, 4, 9, 12, 9, 7, 4].map((k, i) => [i * .3, "pluck", k, -.0 + (i % 2 ? 0 : 0)])],
    ["madal", "मादल", "Hand drum", 3.2, [[0, "drum", 0, -2], [.4, "drum", 7, -1], [.6, "drum", 7, -1], [.8, "drum", 0, -2], [1.2, "drum", 9, -1], [1.6, "drum", 0, -2], [2, "drum", 7, -1], [2.2, "drum", 9, -1], [2.4, "drum", 12, -1]]],
    ["chara", "चरा", "Birds", 4.4, [[0, "bird", 0, 2, .2], [.26, "bird", 4, 2, .18], [.5, "bird", 7, 2, .34], [1.5, "bird", 9, 2, .14], [1.68, "bird", 9, 2, .14], [1.86, "bird", 9, 2, .14], [2.04, "bird", 2, 2, .4], [3.1, "bird", 5, 2, .24], [3.4, "bird", 0, 2, .36]]],
    ["tikho", "तीखो अलार्म", "Loud alarm", 2, [0, .16, .32, .48, 1, 1.16, 1.32, 1.48].map(t => [t, "beep", 11, .8, .1])],
    ["ting", "टिङ", "Ting", 2.2, [[0, "bell", 4, 1], [.22, "bell", 9, 1]]]
  ];
  /* By what it is for. Every note a ratio of small whole numbers above 520 Hz; "odd" has the overtones 1, 3, 5, 7, 9 of a square wave, which woke the most sleepers in the smoke alarm studies.
     Long notes of their own: [id, words, English, what it is, what it is in English, evidence 1–3, what was found, in English, where to read it] */
  const FOR = [
    ["bihan", "बिहान उठ्ने", "Waking up", "५२० Hz को धुन, मिनेटको ११२ ताल", "A tune on 520 Hz, 112 beats a minute", 2, "५० जनाको सर्वेक्षणमा धुन भएको अलार्मले उठ्नेलाई उठेपछिको सुस्ती कम लागेको देखियो। यही धुन जाँचिएको होइन। १ मिनेटसम्म नउठे बलियो ध्वनि बज्छ।", "In a survey of 50 people, those who woke to an alarm with a melody felt less groggy. This very tune was not tested. After a minute without an answer the strong sound takes over.", "https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0215788"],
    ["kaam", "काम, औषधि", "Tasks, medicine", "तीन सुर, दुई पटक", "Three notes, twice", 1, "मिल्ने तीन सुर राखियो, झस्काउँदैन। यसको छुट्टै अध्ययन छैन।", "Three notes that agree, so that it does not startle. There is no study of it.", ""],
    ["sutne", "सुत्ने बेला", "Bedtime", "ढिलो, आफैँ सानो हुँदै जाने", "Slow, growing softer by itself", 1, "शान्त संगीतले मन हल्का गर्ने कुरा धेरै अध्ययनमा छ, तर यही ध्वनि जाँचिएको छैन।", "Many studies find that calm music eases the mind, but this very sound was not tested.", "https://pubmed.ncbi.nlm.nih.gov/31167611/"],
    ["chhutnai", "छुट्नै नहुने", "Must not be missed", "५२० Hz, सबैभन्दा उठाउने", "520 Hz, wakes the most people", 3, "धुवाँको अलार्म जाँच्दा ५२० Hz को यस्तै ध्वनिले ३,१०० Hz को चर्को टिटभन्दा धेरै जनालाई उठायो: बालबालिका, वृद्ध र कान कम सुन्ने पनि। फोनको स्पिकर त्यति ठूलो हुँदैन।", "In smoke alarm tests a 520 Hz sound of this kind woke more people than the shrill 3,100 Hz beep: children, older people and the hard of hearing too. A phone is not as loud as those alarms.", "https://vuir.vu.edu.au/3994/"]
  ];
  // how much softer a tone begins (dB) and how long until it is at its loudest: the same as in BellRing.java
  const GROW = { bihan: [30, 45], kaam: [12, 8], sutne: [12, 10], chhutnai: [18, 12] }, level = (id, s) => { const [q, t] = GROW[id] || [24, 30]; return s >= t ? 1 : 10 ** (-q * (1 - s / t) / 20); };
  const RA = { s: 1, r: 9 / 8, g: 5 / 4, p: 3 / 2, d: 5 / 3, P: 3 / 4, D: 5 / 6, S: 1 / 2 }, SOFT = [[1, 1], [2, .12], [3, .1]], MID = [[1, 1], [2, .15], [3, .22], [5, .06]], ODD = [1, 3, 5, 7, 9].map(h => [h, 1 / h]), LINE = "s1 r1 g1.5 r.5 s1 D1 s2 g1 p1 d1.5 p.5 g1 r1 g2 p1 d1 p1 g1 r1 g1 s2 D1 s1 r1 g1 r1.5 s.5 s2".split(" ").map(x => [x[0], +x.slice(1)]);
  function just(id) {
    const B = 60 / 112, L = { bihan: 64 * B, kaam: 6, sutne: 38, chhutnai: 4 }[id], n = Math.round(L * RATE), a = new Float32Array(n), wrap = id !== "sutne";
    const put = (at, k, d, H, g, { decay = 0, a: up = .03, rel = .08, base = 520 } = {}) => { const s = Math.round(at * RATE), m = Math.round(d * RATE), f = 2 * Math.PI * RA[k] * base / RATE; for (let i = 0; i < m; i++) { if (!wrap && s + i >= n) break; const t = i / RATE, e = .5 * (1 - Math.cos(Math.PI * Math.min(1, t / up))) * .5 * (1 - Math.cos(Math.PI * Math.min(1, (d - t) / rel))); let x = 0; for (const [h, v] of H) if (RA[k] * base * h < 9000) x += v * Math.sin(f * h * i) * (decay ? Math.exp(-decay * (1 + .5 * (h - 1)) * t) : 1); a[(s + i) % n] += g * e * x; } };
    if (id === "bihan") [[MID, .6, .35], [ODD, .7, .45]].forEach(([H, mix, low], j) => { let t = j * 32 * B; for (const [k, d] of LINE) { put(t, k, d * B * .96, H, mix, { a: .05, rel: .12 }); put(t, k, 1.5, H, .6, { decay: 2.6, a: .012 }); t += d * B; } for (let b = 0; b < 32; b += 2) put((j * 32 + b) * B, b % 8 < 4 ? "S" : "P", 1.3, MID, low, { decay: 3, a: .012 }); });
    else if (id === "kaam") for (const [o, g] of [[0, .7], [2.9, 1]]) for (const [t, k, d] of [[0, "s", .32], [.27, "g", .32], [.54, "p", 1.1]]) { put(o + t, k, d, MID, g, { rel: .2 }); put(o + t, k, 1.5, MID, .6 * g, { decay: 2.6, a: .012 }); }
    else if (id === "sutne") { let t = 0; "p4 g4 r4 s4 g4 r4 D4 P5".split(" ").forEach((x, i) => { const d = +x.slice(1) * 1.15, v = .75 ** (i * .55); put(t, x[0], d + 1, SOFT, v, { a: .9, rel: 1.8, base: 260 }); put(t, x[0], 4, SOFT, .3 * v, { decay: 1.2, a: .08, rel: .6, base: 260 }); t += d; }); }
    else for (let k = 0; k < 3; k++) put(k, "s", .5, ODD, 1, { a: .015, rel: .03 });
    return a;
  }
  /* "Only tell me": one short soft sound, about a second. Every one begins and ends gently and stays in the middle of hearing, where nothing is sharp. */
  const SOFTS = [["tuuu", "तुऽऽऽ", "Tuuu", "एउटै लामो, नरम", "One long, soft note"], ["tingek", "टिङ", "Ting", "सानो घण्टी, एक चोट", "A small bell, once"], ["tungtung", "टुङ–टुङ", "Tung-tung", "काठको नरम दुई चोट", "Two soft strokes on wood"], ["thopa", "पानीको थोपा", "Water drop", "दुई थोपा", "Two drops"], ["muskan", "मुस्कान", "Smile", "तल देखि माथि दुई सुर", "Two notes, rising"], ["maun", "आवाज नगर्ने", "No sound", "सूचना र सानो कम्पन मात्र", "Only the notice and a small buzz"]];
  function soft(id) {
    const n = Math.round((id === "maun" ? .2 : 1.25) * RATE), a = new Float32Array(n), W = 2 * Math.PI, note = (at, f, d, g, H, up = .012, k = 3.2, from = f) => { let ph = 0; for (let i = Math.round(at * RATE), j = 0; i < n && j < d * RATE; i++, j++) { const t = j / RATE, q = from + (f - from) * Math.min(1, t / .09); ph += W * q / RATE; const e = (t < up ? .5 - .5 * Math.cos(Math.PI * t / up) : 1) * Math.exp(-k * t) * Math.min(1, (d - t) / .12); for (const [h, v] of H) a[i] += g * v * e * Math.sin(ph * h); } };
    if (id === "tuuu") note(0, 523.25, 1.2, 1, [[1, 1], [2, .1], [3, .03]], .09, 1.5, 493.9); else if (id === "tingek") note(0, 1046.5, 1.2, 1, [[1, 1], [2.0, .18], [2.76, .09]], .006, 4); else if (id === "tungtung") { note(0, 392, .7, 1, [[1, 1], [3.9, .1]], .008, 7); note(.2, 523.25, 1, 1, [[1, 1], [3.9, .08]], .008, 5.5); }
    else if (id === "thopa") { note(0, 1050, .25, .8, [[1, 1]], .006, 16, 520); note(.24, 1320, .5, 1, [[1, 1]], .006, 11, 640); } else if (id === "muskan") { note(0, 659.25, .5, .9, [[1, 1], [2, .12]], .03, 4); note(.17, 880, 1, 1, [[1, 1], [2, .1]], .03, 3.4); }
    return a;
  }
  const named = id => id === "own" ? get().own || T("आफ्नै ध्वनि", "My sound") : id === "phone" ? get().phone || T("फोनको रिङटोन", "Phone ringtone") : (q => T(q[1], q[2]))(FOR.find(x => x[0] === id) || SOFTS.find(x => x[0] === id) || TONES.find(x => x[0] === id) || TONES[0]), made = new Map();
  function wav(a) { const b = new DataView(new ArrayBuffer(44 + a.length * 2)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt())); w(0, "RIFF"); b.setUint32(4, 36 + a.length * 2, true); w(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, "data"); b.setUint32(40, a.length * 2, true); for (let i = 0; i < a.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 32000, true); return new Blob([b.buffer], { type: "audio/wav" }); }
  function build(id) {
    if (made.has(id)) return made.get(id); const own = FOR.some(x => x[0] === id) ? just(id) : SOFTS.some(x => x[0] === id) && soft(id), q = TONES.find(x => x[0] === id) || TONES[0], n = own ? own.length : Math.round(q[3] * RATE), a = own || new Float32Array(n);
    if (!own) for (const [at, v, k, o, d = 1] of q[4]) { const f = 2 * Math.PI * note(k, o), s = Math.round(at * RATE), e = Math.round(Math.min(2.6, v === "bell" || v === "pluck" || v === "drum" ? 2.6 : d) * RATE); for (let i = 0; i < e; i++) a[(s + i) % n] += VOICE[v](i / RATE, f, d); }   // what rings on past the end is heard at the start of the next round
    let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); if (m) for (let i = 0; i < n; i++) a[i] *= (id === "sutne" ? .55 : SOFTS.some(x => x[0] === id) ? .62 : .9) / m; const b = wav(a); made.set(id, b); return b;
  }
  /* one's own sound: kept on this phone only */
  const box = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open("mero-ring", 1); o.onupgradeneeded = () => o.result.createObjectStore("s"); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction("s", mode), r = f(t.objectStore("s")); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });
  const own = () => box("readonly", s => s.get("own")).catch(() => null);
  async function sound(id) { if (id === "own") return await own() || build("ghanti"); return build(id === "phone" ? "ghanti" : id); }
  let raw = null, rawName = "";
  async function bring(file) { const C = new (window.AudioContext || window.webkitAudioContext)(); try { const b = await C.decodeAudioData(await file.arrayBuffer()); raw = b; rawName = file.name.replace(/\.[^.]+$/, "").slice(0, 60); return b.duration; } finally { C.close?.(); } }
  async function keepOwn(from = 0) {
    const d = Math.min(LONG, raw.duration - from), O = new OfflineAudioContext(1, Math.max(1, Math.round(d * RATE)), RATE), s = O.createBufferSource(), g = O.createGain(); s.buffer = raw; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, .05); g.gain.setValueAtTime(1, Math.max(.05, d - .3)); g.gain.linearRampToValueAtTime(0, d); s.connect(g).connect(O.destination); s.start(0, from, d);
    const a = (await O.startRendering()).getChannelData(0); let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); if (m > .01) for (let i = 0; i < a.length; i++) a[i] *= .92 / m; await box("readwrite", s => s.put(wav(a), "own")); sent.delete("own"); const c = get(); c.own = rawName; c.tone = "own"; put(c);
  }

  /* ── playing ── */
  let au = null, url = "", up = 0;
  function hush() { clearInterval(up); if (au) { au.pause(); au.removeAttribute("src"); au = null; } if (url) URL.revokeObjectURL(url); url = ""; playing = ""; try { navigator.vibrate?.(0); } catch {} if (N()) N()("bell.hush").catch(() => {}); draw(); }
  let playing = "";
  async function play(id, loop, soft) {
    hush(); playing = id; if (id === "phone" && N()) { N()("bell.try", { tone: "phone" }).catch(() => {}); draw(); return; }
    const b = await sound(id); if (playing !== id) return; url = URL.createObjectURL(b); const a = au = new Audio(url); a.dataset.plain = "1"; a.loop = !!loop; a.volume = soft ? level(id, 0) : 1; const t0 = Date.now(); a.onended = () => { if (au === a) hush(); }; if (soft) up = setInterval(() => { if (au !== a) return; const s = (Date.now() - t0) / 1000; a.volume = level(id, s); if (id === "bihan" && s > 60) play("chhutnai", true); }, 250); draw();
    try { await a.play(); } catch { if (!loop) hush(); }
  }

  /* ── what the phone must know: the times to come ── */
  const DAY = 864e5, rings = r => r.ring ?? get().mode === "ring", toneOf = r => r.tone || get().tone, over = r => r.done || (r.dismissed && !r.repeat);
  const step = (t, rep, n) => { const d = new Date(t); rep === "daily" ? d.setDate(d.getDate() + n) : rep === "weekly" ? d.setDate(d.getDate() + 7 * n) : rep === "monthly" ? d.setMonth(d.getMonth() + n) : d.setFullYear(d.getFullYear() + n); return +d; };
  function times(now = Date.now()) {
    const l = []; for (const r of app()?.state?.reminders || []) {
      const t = Date.parse(r.dueAt); if (!Number.isFinite(t) || over(r)) continue; const rep = r.repeat && r.repeat !== "none" ? r.repeat : "", one = { id: r.id, title: String(r.title || "").slice(0, 120), note: String(r.note || "").slice(0, 160), ring: rings(r), tone: toneOf(r), soft: get().soft }; if (t > now - 9e4) l.push({ ...one, at: t });
      if (rep) { const b = Date.parse(r.base || r.dueAt), many = { daily: 45, weekly: 12, monthly: 6, yearly: 2 }[rep] || 0; for (let i = 1; i <= many; i++) { const x = step(b, rep, i); if (x > now && x !== t) l.push({ ...one, at: x }); } }
    }
    let w = {}; try { w = JSON.parse(localStorage.getItem("mero.reminder")) || {}; } catch {} const day = w.on && /^\d\d:\d\d$/.test(w.time || "21:00") && (w.time || "21:00"); if (day) for (let i = 0; i < 30; i++) { const d = new Date(now); d.setHours(+day.slice(0, 2), +day.slice(3), 0, 0); d.setDate(d.getDate() + i); if (+d > now - 9e4 && !(i === 0 && wrote())) l.push({ id: "write", title: T("आजको डायरी लेख्ने?", "Write today's page?"), note: "", ring: false, tone: "ting", soft: get().soft, at: +d }); }
    return l.sort((a, b) => a.at - b.at).slice(0, 400);
  }
  const wrote = () => { const d = new Date(Date.now() + 207e5).toISOString().slice(0, 10); return (app().state.entries || []).some(e => e.date === d); };
  const sent = new Set(); let told = "", busy = false;
  async function sync() {
    if (!N() || !app()?.state || busy) return; const c = get(), v = { list: times(), hour: { ...c.hour, text: c.hour.text || "" }, buzz: c.buzz, words: { done: T("सकियो", "Done"), later: T("१० मिनेटपछि", "In 10 minutes"), stop: T("रोक्नुहोस्", "Stop"), secret: T("सम्झाउने समय भयो", "Time for a reminder"), missed: T("छुटेको", "Missed"), ring: T("रिमाइन्डरको अलार्म", "Reminder alarm"), note: T("रिमाइन्डर", "Reminders"), hour: T("हरेक घण्टाको घण्टी", "Hourly bell"), np: en() ? "" : "1" } }, s = JSON.stringify(v); if (s === told) return;
    busy = true; try {
      await take(); for (const id of new Set([...v.list.filter(x => x.ring).slice(0, 60).map(x => x.tone), v.hour.tone, c.tone, "ting", c.soft, ...[c.tone, ...v.list.map(x => x.tone)].includes("bihan") ? ["chhutnai"] : []])) if (id !== "phone" && !sent.has(id)) { const has = await N()("bell.has", { tone: id, v: id === "own" ? c.own : "4" }); if (has !== true) await N()("bell.tone", { tone: id, v: id === "own" ? c.own : "4", file: await window.MeroNative.hand(await sound(id), id + ".wav") }); sent.add(id); }
      await N()("bell.set", v); told = s;
    } catch { } finally { busy = false; }
  }
  // what was answered on the notification while the diary was closed
  async function take() { let l; try { l = await N()("bell.take"); } catch { return; } for (const a of Array.isArray(l) ? l : []) { const r = (app().state.reminders || []).find(x => x.id === a.id); if (!r || over(r)) continue; if (a.a === "done" && Date.parse(r.dueAt) <= (a.t || Date.now())) window.MeroDin?.answer ? window.MeroDin.answer(r.id, "done") : app().reminderDone(r.id); else if (a.a === "later") app().reminderSnooze(r.id, Math.max(1, Math.round((a.t + 6e5 - Date.now()) / 6e4))); close(r.id); } if (l?.length) { app().persist(); app().renderReminders?.(); window.MeroDin?.draw(); } }

  /* ── ringing, in sight ── */
  let ringer = null, queue = [], stopAt = 0;
  const close = id => { queue = queue.filter(x => x.id !== id); if (ringer?.open && ringer.dataset.id === id) end(); };
  function end() { clearTimeout(stopAt); hush(); if (N()) N()("bell.stop").catch(() => {}); if (ringer?.open) ringer.close(); const n = queue.shift(); if (n) show(n); }
  const clock = t => { const d = new Date(t + 207e5), h = d.getUTCHours(); return np((h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0")); }, part = t => { const h = new Date(t + 207e5).getUTCHours(); return h < 4 ? T("राति", "night") : h < 12 ? T("बिहान", "morning") : h < 16 ? T("दिउँसो", "afternoon") : h < 20 ? T("बेलुका", "evening") : T("राति", "night"); };
  function rang(r) { if (!rings(r)) { if (!N() && !ringer?.open && Date.now() - Date.parse(r.dueAt) < 3e5 && get().soft !== "maun") play(get().soft); return false; }   // told, not rung: one soft second (in the app the phone plays it)
    if ( Date.now() - Date.parse(r.dueAt) > 3e5) return false;   // long past: shown on the page, not rung
    if (ringer?.open) { if (ringer.dataset.id !== r.id) queue.push(r); return true; } show(r); return true; }
  function show(r) {
    if (!ringer) { ringer = document.createElement("dialog"); ringer.className = "rg-on"; ringer.dataset.noI18n = ""; document.body.append(ringer); ringer.addEventListener("cancel", e => e.preventDefault()); ringer.onclick = e => { const b = e.target.closest("button"); if (!b) return; const id = ringer.dataset.id; if (b.dataset.a === "done") { window.MeroDin?.answer(id, "done"); } else { app().reminderSnooze(id, 10); window.MeroDin?.draw(); app().toast(T("१० मिनेटपछि फेरि बज्छ।", "It rings again in 10 minutes.")); } end(); tidy(); sync(); }; }
    const t = Date.now(); ringer.dataset.id = r.id; ringer.innerHTML = `<div class="rg-wave" aria-hidden="true"><i></i><i></i><i></i></div><p>${part(t)}</p><time>${clock(t)}</time><h2>${esc(r.title)}</h2>${r.note ? `<p>${esc(r.note)}</p>` : ""}<div class="rg-two"><button type="button" data-a="later">${T("१० मिनेटपछि", "In 10 minutes")}</button><button type="button" class="m" data-a="done">${T("सकियो", "Done")}</button></div>`; if (!ringer.open) ringer.showModal(); document.activeElement?.blur?.();
    if (!N()) { play(toneOf(r), true, true); if (get().buzz) try { navigator.vibrate?.(Array(40).fill([500, 500]).flat()); } catch {} } clearTimeout(stopAt); stopAt = setTimeout(() => { hush(); }, 18e4);
  }
  /* the hour, in a browser: while the diary is open */
  const due = (h, H = get().hour) => H.on && h >= H.from && h <= H.to && (h - H.from) % H.every === 0; let lastHour = -1;
  function hourly() { const d = new Date(Date.now() + 207e5), h = d.getUTCHours(), key = Math.floor((+d) / 36e5), H = get().hour; if (lastHour < 0) { lastHour = key; return; } if (key === lastHour) return; lastHour = key; if (N() || !due(h) || d.getUTCMinutes() > 2) return; play(H.tone); app().toast((en() ? `It is ${clock(Date.now())}` : `${part(Date.now())} ${np(h % 12 || 12)} बज्यो`) + (H.text ? " · " + H.text : "")); }

  /* ── the page where it is all chosen ── */
  let page = null, showTone = "tone";
  const hourName = h => en() ? (h % 12 || 12) + (h < 12 ? " am" : " pm") : part(h * 36e5 - 207e5 + 0) + " " + np(h % 12 || 12), sw = (k, on, t, s) => `<label class="st-row st-toggle rg-sw"><span>${t}${s ? `<small>${s}</small>` : ""}</span><input type="checkbox" data-k="${k}"${on ? " checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>`;
  const row = (id, on, k) => `<div class="rg-t${on ? " on" : ""}"><button type="button" class="rg-p" data-play="${id}" aria-label="${T("सुन्नुहोस्", "Listen")}: ${esc(named(id))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${playing === id ? "M7 6h3.500v12H7zM13.500 6H17v12h-3.500z" : "M8 5.500v13l11-6.500z"}"/></svg></button><button type="button" class="rg-n" data-pick="${id}" data-for="${k}" aria-pressed="${on}"><span>${esc(named(id))}</span><i>${on ? "✓" : ""}</i></button></div>`;
  const softly = c => `<section><h3>${T("सूचना मात्रको ध्वनि, करिब एक सेकेन्ड", "Sound of a notice, about a second")}</h3><div class="rg-us rg-so">${SOFTS.map(q => `<div class="rg-u${c.soft === q[0] ? " on" : ""}"><button type="button" class="rg-p" data-play="${q[0]}" aria-label="${T("सुन्नुहोस्", "Listen")}: ${esc(named(q[0]))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${playing === q[0] ? "M7 6h3.500v12H7zM13.500 6H17v12h-3.500z" : "M8 5.500v13l11-6.500z"}"/></svg></button><button type="button" class="rg-n" data-pick="${q[0]}" data-for="soft" aria-pressed="${c.soft === q[0]}"><span><b>${esc(T(q[1], q[2]))}</b>${T(q[3], q[4])}</span><i>${c.soft === q[0] ? "✓" : ""}</i></button></div>`).join("")}</div><p class="rg-m">${T("एक पटक मात्र बज्छ, अलार्मजस्तो लगातार होइन। फोन साइलेन्टमा छ भने आवाज आउँदैन।", "It sounds once, not on and on like an alarm. On a silent phone there is no sound.")}</p></section>`;
  function draw() {
    if (!page?.open) return; const c = get(), H = c.hour, hrs = (k, v) => `<select data-h="${k}">${[...Array(24)].map((_, h) => `<option value="${h}"${h === v ? " selected" : ""}>${hourName(h)}</option>`).join("")}</select>`, list = k => { const v = k === "tone" ? c.tone : H.tone; return `<div class="rg-l">${TONES.map(q => row(q[0], v === q[0], k)).join("")}${c.own ? row("own", v === "own", k) : ""}${c.phone && N() ? row("phone", v === "phone", k) : ""}</div>`; }, at = $(".sheet1-in", page).scrollTop;
    const use = q => `<div class="rg-u${c.tone === q[0] ? " on" : ""}"><button type="button" class="rg-p" data-play="${q[0]}" aria-label="${T("सुन्नुहोस्", "Listen")}: ${esc(named(q[0]))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${playing === q[0] ? "M7 6h3.500v12H7zM13.500 6H17v12h-3.500z" : "M8 5.500v13l11-6.500z"}"/></svg></button><button type="button" class="rg-n" data-pick="${q[0]}" data-for="tone" aria-pressed="${c.tone === q[0]}"><span><b>${esc(T(q[1], q[2]))}</b>${T(q[3], q[4])}<em>${dots(q[5])} ${T("प्रमाण", "Evidence")}: ${[T("थोरै", "little"), T("मध्यम", "medium"), T("बलियो", "strong")][q[5] - 1]}</em></span><i>${c.tone === q[0] ? "✓" : ""}</i></button><button type="button" class="rg-q" data-why="${q[0]}" aria-expanded="${why === q[0]}" aria-label="${esc(T(q[1], q[2]))}: ${T("किन?", "why?")}">?</button>${why === q[0] ? `<p>${T(q[6], q[7])}${q[8] ? ` <a href="${q[8]}" target="_blank" rel="noopener">${T("अध्ययन पढ्नुहोस्", "Read the study")}</a>` : ""}</p>` : ""}</div>`;
    $(".sheet1-in", page).innerHTML = `<section><h3>${T("रिमाइन्डरको समय भएपछि", "When a reminder is due")}</h3><div class="rg-seg"><button type="button" data-mode="ring" aria-pressed="${c.mode === "ring"}">${T("अलार्म बज्ने", "Ring")}</button><button type="button" data-mode="note" aria-pressed="${c.mode !== "ring"}">${T("सूचना मात्र", "Only tell me")}</button></div>${sw("buzz", c.buzz, T("कम्पन पनि", "Vibrate too"))}</section>
      ${c.mode === "ring" ? "" : softly(c)}${c.mode === "ring" ? "<section>" : `<details class="rg-d rg-big" data-al${openAl ? " open" : ""}><summary>${T("अलार्म बज्ने काममा कुन ध्वनि?", "Which sound when one does ring?")}</summary><section>`}<h3>${T("अलार्मको ध्वनि, कामअनुसार", "Alarm sound, by its purpose")}</h3><div class="rg-us">${FOR.map(use).join("")}</div><p class="rg-m">${T("सबै अलार्म सानोबाट सुरु भई हरेक सेकेन्ड बराबर गतिले ठूलो हुन्छन्। कम्पन पनि बिस्तारै बढ्छ।", "Every alarm begins softly and grows by the same step each second. The vibration grows too.")}</p>
      <details class="rg-d" data-old${openOld || !FOR.some(x => x[0] === c.tone) ? " open" : ""}><summary>${T("पुराना ७ ध्वनि र आफ्नै ध्वनि", "The seven older sounds and my own")}</summary>${list("tone")}</details>
      ${raw ? `<div class="rg-cut"><b>${esc(rawName)}</b>${raw.duration > LONG + 1 ? `<label><span>${T("कहाँबाट सुरु गर्ने", "Begin at")} <output>${mmss(cutAt)}</output></span><input type="range" min="0" max="${Math.floor(raw.duration - LONG)}" value="${cutAt}" data-cut></label>` : ""}<div><button type="button" data-try>${T("सुन्नुहोस्", "Listen")}</button><button type="button" class="m" data-keep>${T("यही राख्नुहोस्", "Use this")}</button></div></div>` : ""}
      <div class="rg-two"><label class="rg-b"><input type="file" accept="audio/*" data-own>${T("आफ्नै ध्वनि छान्नुहोस्", "Choose my own sound")}</label>${N() ? `<button type="button" class="rg-b" data-phone>${T("फोनको रिङटोन", "Phone ringtones")}</button>` : ""}</div></section>${c.mode === "ring" ? `<details class="rg-d rg-big" data-sf${openSf ? " open" : ""}><summary>${T("सूचना मात्रको ध्वनि", "Sound of a notice")}: ${esc(named(c.soft))}</summary>${softly(c)}</details>` : "</details>"}
      <section><h3>${T("हरेक घण्टाको घण्टी", "Hourly bell")}</h3>${sw("hour", H.on, T("घण्टैपिच्छे सम्झाउने", "Remind me every hour"), H.on ? T(`${hourName(H.from)} देखि ${hourName(H.to)} बजेसम्म`, `From ${hourName(H.from)} to ${hourName(H.to)}`) : "")}
      ${H.on ? `<div class="rg-g"><label><span>${T("कहिलेदेखि", "From")}</span>${hrs("from", H.from)}</label><label><span>${T("कहिलेसम्म", "To")}</span>${hrs("to", H.to)}</label></div><div class="rg-seg">${[1, 2, 3].map(n => `<button type="button" data-every="${n}" aria-pressed="${H.every === n}">${n === 1 ? T("हरेक घण्टा", "Every hour") : T(np(n) + " घण्टामा", `Every ${n} hours`)}</button>`).join("")}</div><label class="rg-tx"><span>${T("के सम्झाउने (ऐच्छिक)", "What to say (optional)")}</span><input maxlength="80" data-text value="${esc(H.text)}" placeholder="${T("जस्तै: पानी पिउनुहोस्", "e.g. Drink water")}"></label><div class="rg-ch">${[T("पानी पिउनुहोस्", "Drink water"), T("उठेर हिँड्नुहोस्", "Get up and walk"), T("आँखालाई आराम दिनुहोस्", "Rest your eyes")].map(x => `<button type="button" data-say="${x}">${x}</button>`).join("")}</div><details class="rg-d"${openTone ? " open" : ""}><summary>${T("घण्टीको ध्वनि", "Bell sound")}: ${esc(named(H.tone))}</summary>${list("hour")}</details>` : ""}</section>
      <section><button type="button" class="rg-b w" data-test>${c.mode === "ring" ? T("१० सेकेन्डमा अलार्म बजाएर हेर्नुहोस्", "Try the alarm in 10 seconds") : T("१० सेकेन्डमा सूचना पठाएर हेर्नुहोस्", "Try a notice in 10 seconds")}</button><p class="rg-m">${N() ? T("एप बन्द हुँदा पनि बज्छ। फोन “बाधा नगर्ने” मा छ भने अलार्मको आवाज मात्र आउँछ।", "It rings with the app closed too. In Do Not Disturb only the alarm is heard.") : T("ब्राउजरमा डायरी खुला हुँदा मात्र बज्छ। बन्द हुँदा पनि बजाउन एप राख्नुहोस्।", "In a browser it rings only while the diary is open. Install the app to hear it at any time.")}</p></section>`;
    $(".sheet1-in", page).scrollTop = at;
  }
  let openTone = false, openOld = false, openAl = false, openSf = false, why = "", cutAt = 0; const dots = n => [1, 2, 3].map(i => `<s class="${i <= n ? "y" : ""}"></s>`).join(""); const mmss = s => np(Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"));
  function open() {
    if (!page) {
      page = document.createElement("dialog"); page.className = "sheet1 rg"; page.dataset.noI18n = ""; page.innerHTML = `<header><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><h2></h2></header><div class="sheet1-in"></div>`; document.body.append(page); page.addEventListener("close", () => { hush(); raw = null; });
      page.addEventListener("toggle", e => { if (e.target.matches?.("[data-old]")) openOld = e.target.open; else if (e.target.matches?.("[data-al]")) openAl = e.target.open; else if (e.target.matches?.("[data-sf]")) openSf = e.target.open; else if (e.target.matches?.(".rg-d")) openTone = e.target.open; }, true);
      page.addEventListener("input", e => { if (e.target.matches("[data-cut]")) { cutAt = +e.target.value; $("output", page).textContent = mmss(cutAt); } });
      page.addEventListener("change", async e => {
        const t = e.target, c = get(); if (t.dataset.k === "buzz") { c.buzz = t.checked; put(c); } else if (t.dataset.k === "hour") { c.hour.on = t.checked; put(c); if (t.checked) allow(); draw(); } else if (t.dataset.h) { c.hour[t.dataset.h] = +t.value; if (c.hour.to < c.hour.from) c.hour[t.dataset.h === "to" ? "from" : "to"] = +t.value; put(c); draw(); } else if ("text" in t.dataset) { c.hour.text = t.value.trim(); put(c); }
        else if ("own" in t.dataset && t.files[0]) { const f = t.files[0]; t.value = ""; if (f.size > 40e6) { app().toast(T("फाइल धेरै ठूलो भयो।", "The file is too large.")); return; } try { await bring(f); cutAt = 0; draw(); $(".rg-cut", page)?.scrollIntoView({ block: "center" }); } catch { app().toast(T("यो ध्वनि खोल्न सकिएन।", "This sound could not be opened.")); } }
      });
      page.onclick = async e => {
        const b = e.target.closest("button"); if (!b) return; const d = b.dataset, c = get(); if ("x" in d) page.close(); else if (d.mode) { c.mode = d.mode; put(c); allow(); draw(); } else if (d.why) { why = why === d.why ? "" : d.why; draw(); } else if (d.play) playing === d.play ? hush() : play(d.play); else if (d.pick) { d.for === "hour" ? c.hour.tone = d.pick : d.for === "soft" ? c.soft = d.pick : c.tone = d.pick; put(c); play(d.pick); } else if (d.every) { c.hour.every = +d.every; put(c); draw(); } else if (d.say) { c.hour.text = d.say; put(c); draw(); }
        else if ("try" in d) { hush(); const C = new AudioContext(), s = C.createBufferSource(); s.buffer = raw; s.connect(C.destination); s.start(0, cutAt, 8); s.onended = () => C.close(); } else if ("keep" in d) { b.disabled = true; try { await keepOwn(cutAt); raw = null; app().toast(T("आफ्नै ध्वनि राखियो।", "Your sound is kept.")); } catch { app().toast(T("ध्वनि राख्न सकिएन।", "The sound could not be kept.")); } draw(); }
        else if ("phone" in d) { try { const v = await N()("bell.pick"); if (v?.name) { c.phone = v.name; c.tone = "phone"; put(c); draw(); } } catch { app().toast(T("फोनले त्यो रिङटोन दिएन। “आफ्नै ध्वनि” बाट छान्नुहोस्।", "The phone did not give that ringtone. Choose a file instead.")); } }
        else if ("test" in d) { await allow(); app().addReminder({ title: c.mode === "ring" ? T("अलार्म जाँच", "Alarm test") : T("सूचना जाँच", "Notice test"), dueAt: new Date(Date.now() + 1e4).toISOString() }); const r = app().state.reminders.at(-1); r.test = true; r.ring = c.mode === "ring"; app().persist(); await sync(); near(); page.close(); }
      };
    }
    $("h2", page).textContent = T("अलार्म र ध्वनि", "Alarm and sound"); if (!page.open) page.showModal(); document.activeElement?.blur?.(); draw(); $(".sheet1-in", page).scrollTop = 0;
  }
  async function allow() { try { if (N()) await N()("trip.allow"); else if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission(); } catch {} }

  /* ── where it begins ── */
  const line = () => { const c = get(); return `<button type="button" class="rg-go" data-ringer data-no-i18n><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/></svg><span><b>${T("अलार्म र ध्वनि", "Alarm and sound")}</b><small>${c.mode === "ring" ? esc(named(c.tone)) : T("सूचना मात्र", "Only tell me")}${c.hour.on ? " · " + (c.hour.every === 1 ? T("हरेक घण्टा", "every hour") : T(np(c.hour.every) + " घण्टामा", `every ${c.hour.every} hours`)) : ""}</small></span><i>›</i></button>`; };
  const badge = () => document.querySelectorAll("[data-ringer]").forEach(b => { b.outerHTML = line(); });
  document.addEventListener("click", e => { if (e.target.closest?.("[data-ringer]")) open(); });
  let soon = 0; function near() { clearTimeout(soon); const n = Date.now(), t = (app()?.state?.reminders || []).filter(r => !over(r) && !r.fired).map(r => Date.parse(r.dueAt)).filter(x => x > n).sort((a, b) => a - b)[0]; if (t && t - n < 864e5) soon = setTimeout(() => { app().checkReminders?.(); near(); }, t - n + 40); }
  const tidy = () => { const s = app()?.state, l = s?.reminders || [], k = l.filter(r => !(r.test && (over(r) || Date.parse(r.dueAt) < Date.now() - 6e5))); if (k.length !== l.length) { s.reminders = k; app().persist(); app().renderReminders?.(); window.MeroDin?.draw(); } };
  const beat = () => { tidy(); sync(); hourly(); near(); };
  window.MeroRinger = { open, line, rang, close, sync, take: () => take().then(sync), times, tones: () => [...FOR.map(q => q[0]), ...TONES.map(q => q[0]), ...(get().own ? ["own"] : []), ...(get().phone && N() ? ["phone"] : [])], named, get, put, build, level, FOR, SOFTS, bring, keepOwn, hush, hourly, due };
  setInterval(beat, 6000); document.addEventListener("visibilitychange", () => { sync(); if (!document.hidden) near(); }); setTimeout(beat, 1500);
})();
