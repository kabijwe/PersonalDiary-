/* Mero Diary · Android app: what a page may do in a browser but not inside an app (save a file, share, print, a second window, close),
   done through DiaryActivity. Runs before the diary's own scripts, only in the diary's own page. */
(function () {
  "use strict";
  if (window !== window.top || !window.MeroPort) return;
  const port = window.MeroPort, wait = new Map(); let n = 0;
  port.onmessage = e => { const r = JSON.parse(e.data), w = wait.get(r.id); if (!w) return; wait.delete(r.id); r.ok ? w[0](r.value) : w[1](Object.assign(new Error(r.error || "error"), { name: r.name || "Error" })); };
  const call = (op, more) => new Promise((a, b) => { const id = ++n; wait.set(id, [a, b]); port.postMessage(JSON.stringify(Object.assign({}, more, { id, op }))); });
  const b64 = blob => new Promise((a, b) => { const r = new FileReader(); r.onload = () => a(String(r.result).split(",")[1] || ""); r.onerror = () => b(r.error); r.readAsDataURL(blob); });
  async function hand(blob, name) { const file = "f" + Date.now() + "_" + (++n), STEP = 384 * 1024; let i = 0; do { await call("file.part", { file, name, first: i === 0, data: await b64(blob.slice(i, i + STEP)) }); i += STEP; } while (i < blob.size); return file; }
  let line = Promise.resolve();   // one "where to save" question at a time
  const keep = (blob, name, type) => (line = line.catch(() => {}).then(async () => call("file.save", { file: await hand(blob, name), type: type || blob.type || "application/octet-stream" })).then(ok => { window.MeroApp?.toast(ok ? "फाइल राखियो।" : "फाइल राखिएन।"); }, () => window.MeroApp?.toast("फाइल राख्न सकिएन।")));
  const isFile = a => a.hasAttribute("download") && /^(blob|data):/.test(a.href), take = a => { const name = a.download || "mero-diary", got = fetch(a.href).then(r => r.blob()); got.then(b => keep(b, name), () => window.MeroApp?.toast("फाइल राख्न सकिएन।")); };
  const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { return isFile(this) ? take(this) : click.call(this); };
  document.addEventListener("click", e => { const a = e.target.closest?.("a[download]"); if (a && e.isTrusted && isFile(a)) { e.preventDefault(); take(a); } }, true);

  const def = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
  def(navigator, "canShare", d => !!d && (!!(d.files && d.files.length) || !!(d.text || d.url || d.title)));
  def(navigator, "share", async d => { const files = []; for (const f of d.files || []) files.push({ file: await hand(f, f.name), type: f.type }); return call("share", { files, title: d.title || "", text: [d.text, d.url].filter(Boolean).join("\n") }); });

  // copying asks for a permission a WebView never gives: the phone does it itself
  const clip = navigator.clipboard || {}; def(clip, "writeText", t => call("clip", { text: String(t) })); if (!navigator.clipboard) def(navigator, "clipboard", clip);

  const paper = html => /@page\s*\{[^}]*A5/i.test(html) ? "A5" : "A4", sheet = html => call("print", { html, size: paper(html) }).catch(() => window.MeroApp?.toast("छाप्न सकिएन।"));
  window.print = () => { dispatchEvent(new Event("beforeprint")); call("print", { size: "A4" }).catch(() => window.MeroApp?.toast("छाप्न सकिएन।")).then(() => dispatchEvent(new Event("afterprint"))); };
  // the year book lies in a closed frame and asks from there
  window.addEventListener("message", e => { if (typeof e.data?.meroPrint === "string" && [...document.querySelectorAll(".yb-read iframe")].some(f => f.contentWindow === e.source)) sheet(e.data.meroPrint.replace(/<script[^]*?<\/script>/g, "")); });
  // a report opens over the diary instead of in a second tab
  const open = window.open;
  window.open = (url, ...x) => {
    if (url) { const u = new URL(url, location.href); if (u.origin !== location.origin) { call("open", { url: u.href }); return null; } return open.call(window, url, ...x); }
    const d = document.createElement("dialog"), f = document.createElement("iframe"), b = document.createElement("button"); d.style.cssText = "width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#fff"; f.style.cssText = "width:100%;height:100%;border:0"; b.type = "button"; b.textContent = "×"; b.setAttribute("aria-label", "बन्द गर्नुहोस्"); b.style.cssText = "position:absolute;right:10px;top:8px;width:46px;height:46px;border-radius:50%;border:1px solid #999;background:#fff;color:#111;font-size:24px";
    b.onclick = () => d.close(); d.onclose = () => d.remove(); d.append(f, b); document.body.appendChild(d); d.showModal(); const w = f.contentWindow, set = () => { try { f.contentWindow.print = () => sheet(f.contentDocument.documentElement.outerHTML); } catch {} }; set(); f.addEventListener("load", set); setTimeout(set, 300); return w;
  };
  // a WebView cannot listen by itself: the phone's own voice box does, behind the same name the pages already use
  class Listen { start() { if (this.on) throw new Error("started"); this.on = true; call("voice", { lang: this.lang || "ne-NP" }).then(t => { if (t && !this.off) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 1 }], { isFinal: true })] }); }, e => this.onerror?.({ error: e.name === "NotSupportedError" ? "service-not-allowed" : "aborted" })).then(() => { this.on = false; this.onend?.(); }); } stop() {} abort() { this.off = true; } }
  def(window, "SpeechRecognition", Listen); def(window, "webkitSpeechRecognition", Listen);
  window.MeroNative = { call, hand, sms: null, down: async (blob, name) => call("file.down", { file: await hand(blob, name), type: blob.type }), back: () => { if (window.MeroExit) window.MeroExit(); else call("exit"); } };
  call("sms.state").then(s => { window.MeroNative.sms = s; });
})();
