/* Mero Diary · SMS बाट आम्दानी/खर्च
   server.py reads the phone's inbox with Termux:API (`termux-sms-list`) and sends back only parsed money
   messages from the senders chosen here (bank / eSewa / Khalti …). OTP and other SMS are never read out.
   Every found transaction is checked by the user first (add / flip type / ignore), unless auto-add is on. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp, S = () => app().state, EX = () => window.MeroExpenses;
  const toast = m => app()?.toast?.(m);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const rs = v => "रु " + np((+v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const opt = (k, d) => { try { return JSON.parse(localStorage.getItem("mero.sms." + k) ?? JSON.stringify(d)); } catch { return d; } };
  const setOpt = (k, v) => localStorage.setItem("mero.sms." + k, JSON.stringify(v));
  const token = () => localStorage.getItem("mero.server.token") || "";
  const seen = () => (S().smsSeen ||= []);
  const CHECK_MS = 15 * 60 * 1000;

  let senders = null, pending = opt("pending", []), busy = false, msg = "", showPick = false, lastCheck = opt("last", 0);

  async function api(path, body) {
    const h = { "Content-Type": "application/json" }; if (token()) h.Authorization = "Bearer " + token();
    const r = await fetch(path, body ? { method: "POST", headers: h, body: JSON.stringify(body) } : { headers: h });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "सर्भर उत्तर दिएन (" + r.status + ")");
    return j;
  }
  const known = id => seen().includes(id) || (S().expenses || []).some(x => x.id === "s-" + id);
  const dateOf = t => { const m = String(t.received || "").match(/(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date()); };
  const timeOf = t => { const m = String(t.received || "").match(/(\d{2}):(\d{2})/); return m ? np(m[1] + ":" + m[2]) : ""; };
  const catName = (type, k) => { const c = (type === "income" ? [["salary", "तलब"], ["interest", "ब्याज आम्दानी"], ["commission", "कमिसन"], ["bonus", "बोनस"]] : (EX()?.CATS || [])).find(c => c[0] === k); return c ? c[1] : "अन्य"; };

  function addOne(t) {
    if (known(t.id)) return false;
    const rec = { id: "s-" + t.id, type: t.type, amount: +t.amount, cat: t.cat || "other", note: ("SMS · " + t.sender + (t.note ? " · " + t.note : "")).slice(0, 80), date: dateOf(t), pay: t.pay || "बैंक", fromSms: true, created: Date.now(), updated: Date.now() };
    (S().expenses ||= []).push(rec); seen().push(t.id); return true;
  }
  function savePending() { setOpt("pending", pending.slice(0, 200)); }
  function done(ids) { pending = pending.filter(t => !ids.includes(t.id)); savePending(); if (seen().length > 4000) S().smsSeen = seen().slice(-3000); app().persist(); EX()?.render?.(); }

  async function check(silent) {
    const want = opt("senders", []);
    if (!want.length) { showPick = true; if (!silent) await loadSenders(); return; }
    if (busy) return; busy = true; msg = "SMS जाँच्दै…"; if (!silent) EX()?.render?.();
    try {
      const { items } = await api("/api/sms/scan", { senders: want, limit: 400 });
      const fresh = items.filter(t => !known(t.id) && !pending.some(p => p.id === t.id));
      if (opt("autoAdd", false)) { let n = 0; fresh.forEach(t => { if (addOne(t)) n++; }); if (n) { app().persist(); toast(np(n) + " वटा SMS कारोबार थपियो।"); } }
      else pending = pending.concat(fresh).sort((a, b) => (b.received > a.received ? 1 : -1));
      savePending(); lastCheck = Date.now(); setOpt("last", lastCheck);
      msg = fresh.length ? np(fresh.length) + " वटा नयाँ कारोबार भेटियो।" : "नयाँ कारोबार छैन।";
    } catch (e) { msg = e.message; }
    busy = false; EX()?.render?.();
  }
  async function loadSenders() {
    busy = true; msg = "पठाउनेहरू खोज्दै…"; EX()?.render?.();
    try { senders = (await api("/api/sms/senders")).senders; msg = ""; } catch (e) { msg = e.message; }
    busy = false; EX()?.render?.();
  }

  function html() {
    const want = opt("senders", []);
    const pick = showPick || !want.length;
    const list = pick && senders ? `<div class="sm-pick">${senders.map(s => `<label class="sm-snd"><input type="checkbox" value="${esc(s.sender)}" ${want.includes(s.sender) ? "checked" : ""}><b>${esc(s.sender)}</b><small>${np(s.count)} SMS${s.money ? " · " + np(s.money) + " कारोबार" : ""}</small></label>`).join("") || "<p class=\"sm-msg\">SMS भेटिएन।</p>"}
        <button type="button" class="btn primary sm" id="smSave">छानेका पठाउनेका SMS हेर्नुहोस्</button></div>` : "";
    const rows = pending.map(t => `<div class="sm-tx" data-sm="${esc(t.id)}"><div class="sm-top"><b class="${t.type === "income" ? "sm-inc" : "sm-exp"}">${t.type === "income" ? "+" : "−"} ${rs(t.amount)}</b><small>${esc(window.MeroPatro?.adToBs ? (() => { try { const r = window.MeroPatro.adToBs(Date.parse(dateOf(t) + "T00:00:00Z")); return np(r.day) + " " + r.monthName; } catch { return np(dateOf(t)); } })() : np(dateOf(t)))} ${timeOf(t)}</small></div>
        <small class="sm-meta">${esc(t.sender)} · ${t.type === "income" ? "आम्दानी" : "खर्च"} · ${esc(catName(t.type, t.cat))}${t.note ? " · " + esc(t.note) : ""}${t.balance != null ? " · बाँकी " + rs(t.balance) : ""}</small>
        <div class="sm-acts"><button type="button" class="btn primary sm" data-sm-add>${t.type === "income" ? "आम्दानीमा थप्नुहोस्" : "खर्चमा थप्नुहोस्"}</button><button type="button" class="btn secondary sm" data-sm-flip>${t.type === "income" ? "खर्च हो" : "आम्दानी हो"}</button><button type="button" class="btn secondary sm" data-sm-skip>बेवास्ता</button></div></div>`).join("");
    return `<div class="ex-card sm-card" id="smCard">
      <div class="ex-listhead"><h3 class="ex-h">SMS बाट आम्दानी / खर्च</h3><button type="button" class="btn secondary sm" id="smCheck"${busy ? " disabled" : ""}>${busy ? "जाँच्दै…" : "SMS जाँच्नुहोस्"}</button></div>
      <p class="sm-note">छानेका पठाउनेका SMS मात्र पढिन्छ · OTP र अरू SMS पढिँदैन · पूरा SMS सुरक्षित हुँदैन</p>
      ${want.length && !pick ? `<p class="sm-who">हेर्ने: ${want.map(esc).join(", ")} <button type="button" class="sm-link" id="smPick">बदल्नुहोस्</button></p>` : ""}
      ${list}
      ${msg ? `<p class="sm-msg">${esc(msg)}</p>` : ""}
      ${pending.length ? `<div class="sm-listhead"><span>भेटिएका कारोबार · जाँचेर थप्नुहोस् (${np(pending.length)})</span>${pending.length > 1 ? `<button type="button" class="sm-link" id="smAll">सबै थप्नुहोस्</button>` : ""}</div>${rows}` : ""}
      <label class="st-row st-toggle ex-diary"><span>नयाँ SMS आफैँ जाँच्ने (एप खुला हुँदा हरेक १५ मिनेट)</span><input type="checkbox" id="smAuto" ${opt("auto", false) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
      <label class="st-row st-toggle ex-diary"><span>जाँच नगरी आफैँ थप्ने</span><input type="checkbox" id="smAutoAdd" ${opt("autoAdd", false) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
      ${lastCheck ? `<p class="sm-note">पछिल्लो जाँच: ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(lastCheck)).replace(/\d/g, d => "०१२३४५६७८९"[d])}</p>` : ""}
    </div>`;
  }
  function bind(page) {
    const card = $("#smCard", page); if (!card) return;
    $("#smCheck", card).onclick = () => { if (!opt("senders", []).length) { showPick = true; loadSenders(); } else check(false); };
    $("#smPick", card)?.addEventListener("click", () => { showPick = true; senders ? EX()?.render?.() : loadSenders(); });
    $("#smSave", card)?.addEventListener("click", () => {
      const v = [...card.querySelectorAll(".sm-snd input:checked")].map(i => i.value);
      if (!v.length) return toast("कम्तीमा एउटा पठाउने छान्नुहोस्।");
      setOpt("senders", v); showPick = false; check(false);
    });
    $("#smAuto", card).onchange = e => { setOpt("auto", e.target.checked); schedule(); };
    $("#smAutoAdd", card).onchange = e => setOpt("autoAdd", e.target.checked);
    $("#smAll", card)?.addEventListener("click", () => { let n = 0; pending.forEach(t => { if (addOne(t)) n++; }); toast(np(n) + " वटा थपियो।"); done(pending.map(t => t.id)); });
    card.querySelectorAll("[data-sm]").forEach(row => {
      const t = pending.find(x => x.id === row.dataset.sm); if (!t) return;
      row.querySelector("[data-sm-add]").onclick = () => { if (addOne(t)) toast((t.type === "income" ? "आम्दानी " : "खर्च ") + rs(t.amount) + " थपियो।"); done([t.id]); };
      row.querySelector("[data-sm-flip]").onclick = () => { t.type = t.type === "income" ? "expense" : "income"; t.cat = "other"; savePending(); EX()?.render?.(); };
      row.querySelector("[data-sm-skip]").onclick = () => { seen().push(t.id); done([t.id]); };
    });
  }
  let timer = null;
  function schedule() {
    clearInterval(timer); timer = null;
    if (!opt("auto", false) || !opt("senders", []).length) return;
    timer = setInterval(() => { if (document.visibilityState === "visible") check(true); }, 60 * 1000 * 5);
    if (Date.now() - lastCheck > CHECK_MS) setTimeout(() => check(true), 4000);
  }
  // हरेक ५ मिनेटमा हेर्छ, तर १५ मिनेट नपुगी फेरि सर्भर सोध्दैन
  const _check = check; check = async s => { if (s && Date.now() - lastCheck < CHECK_MS) return; return _check(s); };
  window.MeroSms = { html, bind, check: () => _check(false) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
})();
