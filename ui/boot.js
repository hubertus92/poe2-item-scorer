// The settings and the screen size come from the program first, then the page starts.
(async () => {
  window.BOOT = await window.__TAURI__.core.invoke("get_boot");
  for (const src of ["data.js", "app.js"]) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
})();
