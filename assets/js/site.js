// Language menu (a choice is remembered and wins over detection) and the analytics opt-out button.
for (const menu of document.querySelectorAll("[data-lang-menu]")) {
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
