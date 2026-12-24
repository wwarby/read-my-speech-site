// The support form: posts to the support Worker (Cloud/support in the app's repository) with an invisible
// Turnstile token. Turnstile loads only when the form is touched and runs only when Send is pressed.
const form = document.querySelector("#contact-form");
const sent = document.querySelector("#contact-sent");
const errorBox = form.querySelector(".form__error");
const button = form.querySelector("[type=submit]");
button.disabled = false; // off in the page itself: without this script nothing could be sent
const picker = document.querySelector("#contact-files");
const list = document.querySelector("#file-list");
const EXTENSIONS = /\.(jpe?g|png|gif|webp|heic|heif|mp4|mov|m4v|webm|pdf|txt|log|json|zip)$/i;
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
let files = [], widget = null, waiting = null, ready = null;

function show(key) {
  errorBox.textContent = document.querySelector(`#contact-errors [data-e="${key}"]`)?.textContent ?? key;
  errorBox.hidden = false;
}

function render() {
  list.replaceChildren(...files.map((file, index) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = file.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `${list.dataset.remove} ${file.name}`);
    remove.addEventListener("click", () => { files.splice(index, 1); render(); });
    item.append(name, remove);
    return item;
  }));
}

picker.addEventListener("change", () => {
  const next = [...files, ...picker.files];
  picker.value = "";
  if (next.some((f) => !EXTENSIONS.test(f.name))) return show("type");
  if (next.length > 5 || next.reduce((sum, f) => sum + f.size, 0) > 10 * 1024 * 1024) return show("big");
  errorBox.hidden = true;
  files = next;
  render();
});

function load() {
  ready ??= new Promise((resolve, reject) => {
    window.onTurnstileReady = resolve;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady";
    script.onerror = () => { ready = null; reject(new Error("captcha")); };
    document.head.append(script);
  }).then(() => {
    widget = window.turnstile.render("#turnstile", {
      sitekey: local ? "1x00000000000000000000AA" : form.dataset.sitekey,
      action: "contact", execution: "execute", appearance: "interaction-only",
      callback: (token) => waiting?.resolve(token),
      "error-callback": () => { waiting?.reject(new Error("captcha")); return true; },
    });
  });
  return ready;
}
form.addEventListener("focusin", () => load().catch(() => {}), { once: true });

async function token() {
  await load();
  window.turnstile.reset(widget);
  return new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(new Error("captcha")), 60_000); // the check can go quiet for good
    waiting = {
      resolve: (value) => { clearTimeout(late); resolve(value); },
      reject: (error) => { clearTimeout(late); reject(error); },
    };
    window.turnstile.execute("#turnstile");
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.hidden = true;
  const data = new FormData(form);
  const required = ["name", "email", "message"].map((n) => form.elements[n]);
  for (const field of required) field.toggleAttribute("aria-invalid", !field.value.trim());
  if (required.some((f) => !f.value.trim())) { show("required"); return required.find((f) => !f.value.trim()).focus(); }
  if (!form.elements.email.checkValidity()) { form.elements.email.setAttribute("aria-invalid", "true"); return show("email"); }
  button.disabled = true;
  button.textContent = button.dataset.busy;
  try {
    let value;
    try { value = await token(); } catch { return show("captcha"); }
    data.set("cf-turnstile-response", value);
    data.set("page", location.href);
    for (const file of files) data.append("attachment", file, file.name);
    let response;
    try { response = await fetch(form.dataset.endpoint, { method: "POST", body: data, signal: AbortSignal.timeout(120_000) }); } catch { return show("offline"); }
    const result = await response.json().catch(() => ({ ok: false }));
    if (!result.ok) return show({ captcha: "captcha", too_big: "big", rate: "rate", invalid: "required" }[result.error] ?? "failed");
    window.usage?.track("support_sent", { kind: data.get("kind") });
    form.reset();
    files = [];
    render();
    form.hidden = true;
    sent.hidden = false;
    sent.focus();
  } finally {
    button.disabled = false;
    button.textContent = button.dataset.label;
  }
});

sent.querySelector("button").addEventListener("click", () => { sent.hidden = true; form.hidden = false; });
