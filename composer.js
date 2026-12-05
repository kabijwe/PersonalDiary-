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

  function renderMoods() {
    if (!moodSelect || !moodBox) return;
    moodBox.innerHTML = "";
    Array.from(moodSelect.options).forEach(opt => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cmp-mood" + (opt.value === moodSelect.value ? " is-on" : "");
      b.textContent = opt.textContent;
      b.setAttribute("aria-pressed", opt.value === moodSelect.value ? "true" : "false");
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

  // Run our sync every time app.js opens the editor.
  const open = dialog.showModal.bind(dialog);
  dialog.showModal = function () {
    open();
    syncAuthor();
    renderMoods();
    updateCount();
    setVoiceOpen(false);
    requestAnimationFrame(autoGrow);
  };
})();
