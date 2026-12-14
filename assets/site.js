// ─────────────────────────────────────────────────────────────────────────────
// App name — locked as "Overtone" and baked into every HTML page, so the site
// reads correctly with JavaScript disabled. This script only matters if the
// name ever changes again: edit APP_NAME, then re-bake the HTML, e.g.
//   grep -rl "Overtone" --include=*.html . | xargs sed -i 's/Overtone/NewName/g'
const APP_NAME = "Overtone";
// ─────────────────────────────────────────────────────────────────────────────
const BAKED_NAME = "Overtone";

if (APP_NAME !== BAKED_NAME) {
  document.querySelectorAll("[data-app]").forEach((el) => { el.textContent = APP_NAME; });
  document.querySelectorAll("[data-app-alt]").forEach((el) => { el.setAttribute("alt", APP_NAME + " app icon"); });
  document.title = document.title.split(BAKED_NAME).join(APP_NAME);
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.content = desc.content.split(BAKED_NAME).join(APP_NAME);
  document.querySelectorAll("[aria-label]").forEach((el) => {
    el.setAttribute("aria-label", el.getAttribute("aria-label").split(BAKED_NAME).join(APP_NAME));
  });
}
