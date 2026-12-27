// Mero Diary — social-style post composer helpers.
// Works only with the DOM of #editorDialog; all saving, media and voice logic stays in app.js.
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const dialog = $("#editorDialog");
  if (!dialog) return;

  const NP = "०१२३४५६७८९";
  const toNp = n => String(n).replace(/\d/g, d => NP[d]);

  const moodSelect = $("#entryMood");
  const moodBox = $("#cmpMoods");
  const body = $("#entryContent");
  const count = $("#cmpCount");
  const voice = $("#cmpVoice");
  const mic = $("#cmpMic");

  function syncAuthor() {
    const mark = document.querySelector(".brand-mark");
    const name = document.querySelector(".brand b");
    const sign = document.querySelector(".brand small");
    if (mark && mark.textContent.trim()) $("#cmpAvatar").textContent = mark.textContent.trim();
    if (name && name.textContent.trim()) $("#cmpName").textContent = name.textContent.trim();
    if (sign && sign.textContent.trim()) $("#cmpSign").textContent = sign.textContent.trim();
  }

  const MOOD_EMOJI = { "शान्त": "😌", "खुसी": "😊", "उत्साहित": "🤩", "सोचमग्न": "🤔", "उदास": "😔", "कृतज्ञ": "🙏" };
  function renderMoods() {
    if (!moodSelect || !moodBox) return;
    moodBox.innerHTML = "";
    Array.from(moodSelect.options).forEach(opt => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cmp-mood" + (opt.value === moodSelect.value ? " is-on" : "");
      b.textContent = opt.textContent;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", opt.value === moodSelect.value ? "true" : "false");
      b.addEventListener("click", () => {
        moodSelect.value = opt.value;
        moodSelect.dispatchEvent(new Event("change", { bubbles: true }));
        renderMoods();
      });
      moodBox.appendChild(b);
    });
  }

  function updateCount() {
    if (!body || !count) return;
    const words = body.value.trim() ? body.value.trim().split(/\s+/).length : 0;
    count.textContent = toNp(words) + " शब्द";
  }

  function autoGrow() {
    if (!body) return;
    body.style.height = "auto";
    body.style.height = Math.min(body.scrollHeight, 420) + "px";
  }

  function setVoiceOpen(open) {
    if (!voice || !mic) return;
    voice.hidden = !open;
    mic.classList.toggle("is-on", open);
    mic.setAttribute("aria-pressed", open ? "true" : "false");
  }

  if (mic) mic.addEventListener("click", () => {
    const opening = voice.hidden;
    setVoiceOpen(opening);
    const start = $("#voiceStart");
    if (opening && start && !start.disabled) start.click();
  });

  if (body) body.addEventListener("input", () => { updateCount(); autoGrow(); });

  /* ---- आजको अवस्था: tap scales and a sleep stepper, so no keyboard is needed ---- */
  const scales = Array.from(dialog.querySelectorAll(".cmp-scale"));
  function renderScale(box) {
    const input = $("#" + box.dataset.scale), words = box.dataset.words.split("|");
    const seg = box.querySelector(".cmp-seg"), val = +input.value || 0;
    if (!seg.children.length) {
      for (let i = 1; i <= 5; i++) {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.v = i; b.setAttribute("role", "radio"); b.setAttribute("aria-label", words[i - 1]);
        b.addEventListener("click", () => {
          input.value = i; input.dispatchEvent(new Event("input", { bubbles: true })); renderScale(box);
        });
        seg.appendChild(b);
      }
    }
    Array.from(seg.children).forEach(b => {
      const v = +b.dataset.v;
      b.classList.toggle("is-fill", v <= val); b.classList.toggle("is-on", v === val);
      b.setAttribute("aria-checked", v === val ? "true" : "false");
    });
    box.querySelector(".cmp-scale-word").textContent = words[val - 1] || "";
    box.dataset.level = val;
  }
  const sleepInput = $("#entrySleep"), sleepOut = $("#cmpSleepOut");
  function renderSleep() {
    if (!sleepInput || !sleepOut) return;
    const v = sleepInput.value === "" ? null : +sleepInput.value;
    sleepOut.textContent = v == null ? "—" : toNp(String(v).replace(".5", "½").replace(/^0½/, "½")) + " घण्टा";
    sleepOut.classList.toggle("is-empty", v == null);
  }
  dialog.querySelectorAll("[data-sleep]").forEach(btn => btn.addEventListener("click", () => {
    const cur = sleepInput.value === "" ? 7 - (+btn.dataset.sleep) : +sleepInput.value;   // first tap lands on 7 घण्टा
    sleepInput.value = Math.max(0, Math.min(16, cur + (+btn.dataset.sleep)));
    renderSleep();
  }));
  function renderState() { scales.forEach(renderScale); renderSleep(); }

  /* ---- कृतज्ञता: Enter moves to the next line ---- */
  ["grat1", "grat2", "grat3"].forEach((id, i, all) => {
    const el = $("#" + id); if (!el) return;
    el.addEventListener("keydown", e => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const next = all[i + 1] && $("#" + all[i + 1]);
      next ? next.focus() : el.blur();
    });
  });

  /* ---- keyboard: keep the composer inside the visible area and the focused field in view ---- */
  const vv = window.visualViewport;
  function fitToKeyboard() {
    if (!vv || !dialog.open) return;
    const h = Math.round(vv.height);
    dialog.style.setProperty("--cmp-vh", h / (parseFloat(getComputedStyle(document.body).zoom) || 1) + "px");   // larger letters zoom the body
    dialog.classList.toggle("kb-open", window.innerHeight - h > 120);
  }
  if (vv) { vv.addEventListener("resize", fitToKeyboard); vv.addEventListener("scroll", fitToKeyboard); }
  dialog.addEventListener("focusin", e => {
    const el = e.target;
    if (!el.matches("input:not([type=file]):not([type=range]), textarea, select")) return;
    setTimeout(() => {
      fitToKeyboard();
      // scroll only the composer's own list, so the top bar with "सुरक्षित" never moves off screen
      dialog.scrollTop = 0; const form = $("#entryForm"); if (form) form.scrollTop = 0;
      const sc = dialog.querySelector(".cmp-scroll"); if (!sc) return;
      const r = el.getBoundingClientRect(), box = sc.getBoundingClientRect();
      if (el === body) { if (r.bottom > box.bottom - 12) sc.scrollBy({ top: Math.min(r.bottom - box.bottom + 40, r.top - box.top - 12), behavior: "smooth" }); return; }
      const target = r.top - box.top - (box.height - r.height) / 2;
      if (r.top < box.top + 8 || r.bottom > box.bottom - 8 || Math.abs(target) > box.height * .3) sc.scrollBy({ top: target, behavior: "smooth" });
    }, 320);
  });
  dialog.addEventListener("focusout", () => setTimeout(fitToKeyboard, 200));

  // Run our sync every time app.js opens the editor.
  const open = dialog.showModal.bind(dialog);
  dialog.showModal = function () {
    open();
    syncAuthor();
    renderMoods();
    renderState();
    fitToKeyboard();
    updateCount();
    setVoiceOpen(false);
    requestAnimationFrame(autoGrow);
  };
})();
