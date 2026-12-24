// Language menu (a choice is remembered and wins over detection) and the analytics opt-out button.
for (const menu of document.querySelectorAll("[data-lang-menu]")) {
  // Back and forward can restore the page with the other language still picked.
  const here = menu.querySelector("[selected]")?.value;
  addEventListener("pageshow", () => setTimeout(() => (menu.value = here)));
  menu.addEventListener("change", () => {
    try { localStorage.setItem("lang", menu.selectedOptions[0].dataset.code); } catch {}
    location.assign(menu.value);
  });
}
const optout = document.querySelector("[data-optout]");
optout?.addEventListener("click", () => {
  try { localStorage.setItem("usage-analytics-opt-out", "1"); } catch {}
  window.usage?.optOut();
  optout.textContent = optout.dataset.done;
  optout.disabled = true;
});
