/* Mero Diary · where there is no server (the Android app, the page on GitHub) nothing is offered that needs one: friends, online account, server backup and sync. */
(() => {
  "use strict";
  if (!window.MeroNative && !/\.github\.io$/.test(location.hostname)) return;
  if (!window.MeroNet?.on) document.documentElement.classList.add("alone");
  const css = document.createElement("style"); css.textContent = `.alone :is([data-page="friends"],[data-page-go="friends"],[data-go="friends"],[data-pm="friends"],[data-p="friends"],[data-k="friends"],[data-id="friends"],[data-nav="friends"],[data-feed-tab="friends"],[data-menu-tool="friends"],#profOnline,.cmp-privacy,#su-login,label:has([data-side="friends"]),details:has(>.ft-steps),.no-server){display:none!important}.never{display:none!important}.alone .only-alone{display:block!important}.alone .fd-tabs{grid-template-columns:1fr!important}`; document.head.append(css);
  const NEVER = ["सर्भर (मालिक मात्र)", "अरूसँग एप साझा"], HEADS = ["सर्भर ब्याकअप (गोप्य)", "केन्द्रीय डाटाबेस सिंक", ...NEVER], EN = HEADS.map(h => window.MERO_DICT?.[h]).filter(Boolean);
  const tidy = () => {
    document.querySelectorAll("#page-settings h4.st-title").forEach(h => { if (h.classList.contains("no-server") || !HEADS.concat(EN).includes(h.textContent.trim())) return; const c = NEVER.concat(NEVER.map(x => window.MERO_DICT?.[x])).includes(h.textContent.trim()) ? "never" : "no-server"; h.classList.add("no-server", c); let n = h.nextElementSibling; while (n && !n.matches("h4.st-title")) { n.classList.add("no-server", c); if (n.matches(".st-group")) break; n = n.nextElementSibling; } });
    document.querySelectorAll('#page-settings option[value="friends"]').forEach(o => { o.hidden = o.disabled = document.documentElement.classList.contains("alone") && !o.selected; });
    if (window.MeroNative && window.MeroNative.sms && !window.MeroNative.sms.built) document.querySelectorAll('#page-expenses :is(button,h4)').forEach(b => { if (/^SMS( बाट)?$|^From SMS$/.test(b.textContent.trim())) b.classList.add("never"); });
  };
  let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(tidy, 120); }; for (const id of ["page-settings", "page-expenses"]) { const e = document.getElementById(id); if (e) new MutationObserver(soon).observe(e, { childList: true, subtree: true }); }
  soon();
})();
