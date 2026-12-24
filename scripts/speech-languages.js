// Writes _data/speech_languages.yml: the languages the app can follow, named in each site language.
// Pages put the list where their text says {languages}. Change SPEECH here when the app's list changes,
// then run `node scripts/speech-languages.js` (and check the "20" in each language's hero.languages).
const fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..");
const SPEECH = "en fr de es it pt ja ko zh yue hi ru sv nb th uk sk bn ta kn".split(" ");
// Names CLDR gets wrong for this list: it calls Mandarin plain "Chinese", and Bengali "Bangla" in English.
const MANDARIN = {
  "en": "Mandarin Chinese",
  "ar": "الصينية المندرينية",
  "bn": "ম্যান্ডারিন চীনা",
  "ca": "xinès mandarí",
  "cs": "mandarínská čínština",
  "da": "mandarin",
  "de": "Mandarin",
  "el": "μανδαρινικά",
  "es": "chino mandarín",
  "es-419": "chino mandarín",
  "fi": "mandariinikiina",
  "fr": "chinois mandarin",
  "fr-CA": "mandarin",
  "gu": "મેન્ડેરિન ચાઇનીઝ",
  "he": "סינית מנדרינית",
  "hi": "मंदारिन चीनी",
  "hr": "mandarinski kineski",
  "hu": "mandarin kínai",
  "id": "Mandarin",
  "it": "cinese mandarino",
  "ja": "中国語（北京語）",
  "kn": "ಮ್ಯಾಂಡರಿನ್ ಚೈನೀಸ್",
  "ko": "중국어(표준어)",
  "kok": "मँडारिन चिनी",
  "mai": "मंदारिन चीनी",
  "ml": "മാൻഡറിൻ ചൈനീസ്",
  "mr": "मँडरिन चिनी",
  "ms": "Mandarin",
  "nb": "mandarin",
  "ne": "मन्दारिन चिनियाँ",
  "nl": "Mandarijn",
  "or": "ମାଣ୍ଡାରିନ ଚାଇନିଜ",
  "pa": "ਮੈਂਡਰਿਨ ਚੀਨੀ",
  "pl": "mandaryński",
  "pt-BR": "chinês mandarim",
  "pt-PT": "chinês mandarim",
  "ro": "chineză mandarină",
  "ru": "китайский (путунхуа)",
  "sk": "mandarínska čínština",
  "sv": "mandarin",
  "ta": "மாண்டரின் சீனம்",
  "te": "మాండరిన్ చైనీస్",
  "th": "จีนกลาง",
  "tr": "Mandarin Çincesi",
  "uk": "китайська (путунхуа)",
  "ur": "مینڈرین چینی",
  "vi": "Quan Thoại",
  "zh-Hans": "普通话",
  "zh-Hant": "國語（華語）",
  "zh-HK": "普通話",
};
const rows = [...fs.readFileSync(path.join(root, "_data/languages.yml"), "utf8").matchAll(/code: ([\w-]+),/g)].map((m) => m[1]);
const out = rows.map((code) => {
  const names = new Intl.DisplayNames([code], { type: "language" });
  const list = SPEECH.map((s) => (s === "zh" ? MANDARIN[code] : s === "bn" && code === "en" ? "Bengali" : names.of(s === "nb" ? "no" : s)));
  return `${JSON.stringify(code)}: ${JSON.stringify(new Intl.ListFormat(code, { type: "conjunction" }).format(list))}`;
});
if (require.main === module) fs.writeFileSync(path.join(root, "_data/speech_languages.yml"), out.join("\n") + "\n");
module.exports = { SPEECH, expected: out };
