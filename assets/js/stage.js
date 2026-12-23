// The speaking screen, acted out in the page: one word lit, spoken words dimmed, the line being said on the
// reading line. The text comes from the page's #demo JSON, so every language plays its own speech.
const demo = JSON.parse(document.querySelector("#demo").textContent);
const lang = document.documentElement.lang;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const unspaced = /^(zh|ja|th|yue)/.test(lang) && window.Intl?.Segmenter;

function split(line) {
  if (!unspaced) return line.split(/(?<= )/);
  const parts = [];
  for (const piece of new Intl.Segmenter(lang, { granularity: "word" }).segment(line)) {
    // Punctuation stays with the word before it, so it never lights on its own.
    if (parts.length && !piece.isWordLike) parts[parts.length - 1] += piece.segment;
    else parts.push(piece.segment);
  }
  return parts;
}

class Stage {
  constructor(el) {
    this.el = el;
    this.role = el.dataset.stage;
    this.view = el.querySelector(".stage__view");
    this.scroll = el.querySelector("[data-lines]");
    this.status = el.querySelector("[data-status]");
    this.bubble = el.querySelector("[data-bubble]");
    this.count = el.querySelector("[data-count]");
    this.words = [];
    this.lines = [];
    let para = document.createElement("div");
    para.className = "para";
    for (const text of demo.speech) {
      if (!text) {
        this.scroll.append(para);
        para = document.createElement("div");
        para.className = "para";
        continue;
      }
      const line = document.createElement("span");
      line.className = "line";
      for (const part of split(text)) {
        const word = document.createElement("span");
        word.className = "w";
        word.textContent = part;
        line.append(word);
        this.words.push({ el: word, line: this.lines.length, text: part });
      }
      para.append(line, unspaced ? "" : " ");
      this.lines.push(line);
    }
    this.scroll.append(para);
    this.paras = [...this.scroll.children];
    // Start part-way into the first sentence, so a still picture already shows the idea.
    this.at = Math.max(0, this.words.findIndex((w) => w.line === 3) + 1);
    this.mode = "read";
    this.timer = 0;
    this.visible = false;
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.visible ? this.play() : this.stop();
    }, { threshold: 0.2 }).observe(el);
    new ResizeObserver(() => this.render()).observe(this.view);
    this.render();
  }

  get layout() { return this.el.dataset.layout; }

  render() {
    const current = this.words[this.at];
    this.words.forEach((w, i) => {
      w.el.className = i === this.at ? "w is-now" : i < this.at ? "w is-said" : w.line === current.line ? "w is-near" : "w";
    });
    this.lines.forEach((line, i) => {
      line.classList.toggle("is-current", i === current.line);
      line.classList.toggle("is-next", i === current.line + 1);
    });
    const para = current.el.closest(".para");
    this.paras.forEach((p) => p.classList.toggle("is-current", p === para));
    this.count.textContent = this.layout === "cards" ? `${this.paras.indexOf(para) + 1} / ${this.paras.length}` : "";
    let target = 0;
    if (this.layout === "phrases" || this.layout === "page") {
      // In a full page a line can start mid-row, so follow the word itself.
      const anchor = this.layout === "page" ? current.el : current.el.parentElement;
      target = anchor.offsetTop - this.view.clientHeight * 0.3;
    }
    this.scroll.style.transform = `translateY(${-target}px)`;
  }

  say(key) { this.status.textContent = demo[key]; }

  play() {
    clearTimeout(this.timer);
    if (!this.visible) return;
    const word = this.words[this.at];
    const lastOfLine = this.words[this.at + 1]?.line !== word.line;
    const wait = 240 + Math.min(word.text.length, 10) * 34 + (lastOfLine ? 320 : 0) + (/[.!?。！？।]/.test(word.text) ? 420 : 0);
    this.timer = setTimeout(() => {
      this.at = this.at + 1 < this.words.length ? this.at + 1 : 0;
      this.render();
      this.play();
    }, this.at === this.words.length - 1 ? 2600 : wait);
  }

  stop() { clearTimeout(this.timer); }

  // The four moments of the "it follows you" section.
  act(mode) {
    this.stop();
    clearTimeout(this.later);
    this.mode = mode;
    this.el.dataset.mode = mode;
    this.bubble.textContent = "";
    this.say({ read: "listening", pause: "waiting", adlib: "off", noise: "pace" }[mode]);
    if (mode === "read" || mode === "noise") this.play();
    if (mode === "adlib" && !still) {
      const parts = split(demo.adlib);
      let i = 0;
      const type = () => {
        this.bubble.textContent += parts[i++];
        if (i < parts.length) this.later = setTimeout(type, 260);
      };
      type();
    } else if (mode === "adlib") this.bubble.textContent = demo.adlib;
  }
}

// The hero plays at once; the others are built when they come near, so loading the page stays light.
const stages = {};
function start(el) {
  const role = el.dataset.stage;
  const stage = (stages[role] ??= new Stage(el));
  // A moment holds until another is chosen; reading off screen never resumes it by itself.
  if (role === "follow" && !stage.held) {
    const play = stage.play.bind(stage);
    stage.play = () => { if (stage.mode === "read" || stage.mode === "noise") play(); };
    stage.held = true;
  }
  return stage;
}
const near = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) { near.unobserve(entry.target); start(entry.target); }
}, { rootMargin: "400px" });
for (const el of document.querySelectorAll("[data-stage]")) el.dataset.stage === "hero" ? start(el) : near.observe(el);
const stageNamed = (role) => start(document.querySelector(`[data-stage="${role}"]`));

for (const button of document.querySelectorAll("[data-moment]")) {
  button.addEventListener("click", () => {
    for (const other of document.querySelectorAll("[data-moment]")) other.setAttribute("aria-pressed", other === button);
    stageNamed("follow").act(button.dataset.moment);
    document.querySelector("[data-caption]").textContent = button.querySelector("span").textContent;
  });
}
for (const button of document.querySelectorAll("[data-layout-choice]")) {
  button.addEventListener("click", () => {
    for (const other of document.querySelectorAll("[data-layout-choice]")) other.setAttribute("aria-pressed", other === button);
    const stage = stageNamed("layouts");
    stage.el.dataset.layout = button.dataset.layoutChoice;
    stage.scroll.style.transition = "none";
    stage.render();
    requestAnimationFrame(() => (stage.scroll.style.transition = ""));
  });
}
document.querySelector("[data-size]")?.addEventListener("input", (event) => {
  const stage = stageNamed("layouts");
  stage.el.style.setProperty("--size", event.target.value / 100);
  stage.render();
});
document.fonts?.ready.then(() => Object.values(stages).forEach((s) => s.render()));
