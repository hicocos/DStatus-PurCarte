import i18next, { type BackendModule } from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import simplifiedChinese from "./locales/zh_CN.json";

export const availableLanguages = [
  { code: "en-US", name: "English" },
  { code: "id-ID", name: "Bahasa Indonesia" },
  { code: "ja-JP", name: "日本語" },
  { code: "zh-CN", name: "简体中文" },
  { code: "zh-TW", name: "繁體中文" },
];

const traditionalChinese = () => import("./locales/zh_TW.json");
const loaders = {
  "en-US": () => import("./locales/en.json"),
  "id-ID": () => import("./locales/id_ID.json"),
  "ja-JP": () => import("./locales/ja_JP.json"),
  "zh-TW": traditionalChinese,
  "zh-HK": traditionalChinese,
  "zh-MO": traditionalChinese,
};

const backend: BackendModule = {
  type: "backend",
  init() {},
  read(language, _namespace, callback) {
    const load = loaders[language as keyof typeof loaders];
    if (!load) { callback(null, {}); return; }
    load().then(bundle => callback(null, bundle.default), error => callback(error, false));
  },
};

const defaultResources = { translation: simplifiedChinese };
export const languageReady = i18next
  .use(backend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { "zh-CN": defaultResources, "zh-SG": defaultResources },
    partialBundledLanguages: true,
    supportedLngs: ["zh-CN", "zh-SG", ...Object.keys(loaders)],
    load: "currentOnly",
    fallbackLng: "zh-CN",
    interpolation: { escapeValue: false },
    detection: {
      order: ["querystring", "localStorage", "cookie", "navigator", "htmlTag"],
      lookupLocalStorage: "dstatus-purcarte-plus.language",
      caches: ["localStorage"],
    },
  });
