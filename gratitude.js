/* Mero Diary · कृतज्ञताका ३ कुरा: lines that grow as you write (no sideways scrolling), Enter goes to the next line
   instead of saving the post, the field scrolls above the keyboard, quick idea words, and a filled count */
(function () {
  "use strict";
  const ids = ["grat1", "grat2", "grat3"];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const fields = () => ids.map(id => document.getElementById(id)).filter(Boolean);
  function grow(t) { t.style.height = "auto"; t.style.height = Math.max(44, t.scrollHeight) + "px"; }
  function refresh() {
    const f = fields(); f.forEach(t => { grow(t); t.closest(".cmp-grat-row")?.classList.toggle("filled", !!t.value.trim()); });
    const c = document.getElementById("gratCount"); if (c) { const n = f.filter(t => t.value.trim()).length; c.textContent = np(n) + "/३"; c.classList.toggle("done", n === 3); }
  }
  function boot() {
    const f = fields(); if (!f.length) return;
    f.forEach((t, i) => {
      t.addEventListener("input", () => { if (/\n/.test(t.value)) t.value = t.value.replace(/\n+/g, " "); refresh(); });
      t.addEventListener("keydown", e => {
        if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
        e.preventDefault(); e.stopPropagation();
        const next = f[i + 1]; if (next) next.focus(); else t.blur();
      });
      t.addEventListener("focus", () => setTimeout(() => t.scrollIntoView({ behavior: "smooth", block: "center" }), 280));
    });
    document.querySelectorAll("[data-grat-idea]").forEach(b => b.addEventListener("click", () => {
      const t = f.find(x => x === document.activeElement) || f.find(x => !x.value.trim()) || f[f.length - 1];
      const word = b.dataset.gratIdea;
      t.value = t.value.trim() ? t.value.trim() + " " + word : word + "का लागि ";
      refresh(); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    }));
    // keep heights/count right when the editor fills in an old post or resets for a new one
    const dlg = document.getElementById("editorDialog");
    if (dlg) new MutationObserver(() => { if (dlg.open) requestAnimationFrame(refresh); }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
    document.getElementById("entryForm")?.addEventListener("reset", () => setTimeout(refresh, 0));
    refresh();
  }
  window.MeroGratitude = { refresh };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
