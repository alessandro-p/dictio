type Language = {
  /** BCP 47, stored on glossaries. A shipped code never changes. */
  code: string;
  name: string;
  /** Codes speech voices use for this language, best match first. */
  voiceCodes: readonly string[];
  direction: "ltr" | "rtl";
};

/**
 * Every language a glossary can use, alphabetical by name. The list only
 * grows: removing one would orphan the glossaries that use it.
 */
export const LANGUAGES = [
  { code: "ar", name: "Arabic", voiceCodes: ["ar"], direction: "rtl" },
  { code: "bg", name: "Bulgarian", voiceCodes: ["bg"], direction: "ltr" },
  { code: "ca", name: "Catalan", voiceCodes: ["ca"], direction: "ltr" },
  {
    code: "zh-Hans",
    name: "Chinese (Simplified)",
    voiceCodes: ["zh-CN", "zh"],
    direction: "ltr",
  },
  {
    code: "zh-Hant",
    name: "Chinese (Traditional)",
    voiceCodes: ["zh-TW", "zh-HK", "zh"],
    direction: "ltr",
  },
  { code: "hr", name: "Croatian", voiceCodes: ["hr"], direction: "ltr" },
  { code: "cs", name: "Czech", voiceCodes: ["cs"], direction: "ltr" },
  { code: "da", name: "Danish", voiceCodes: ["da"], direction: "ltr" },
  { code: "nl", name: "Dutch", voiceCodes: ["nl"], direction: "ltr" },
  { code: "en", name: "English", voiceCodes: ["en"], direction: "ltr" },
  { code: "eo", name: "Esperanto", voiceCodes: ["eo"], direction: "ltr" },
  { code: "et", name: "Estonian", voiceCodes: ["et"], direction: "ltr" },
  { code: "fi", name: "Finnish", voiceCodes: ["fi"], direction: "ltr" },
  { code: "fr", name: "French", voiceCodes: ["fr"], direction: "ltr" },
  { code: "de", name: "German", voiceCodes: ["de"], direction: "ltr" },
  { code: "el", name: "Greek", voiceCodes: ["el"], direction: "ltr" },
  { code: "he", name: "Hebrew", voiceCodes: ["he", "iw"], direction: "rtl" },
  { code: "hi", name: "Hindi", voiceCodes: ["hi"], direction: "ltr" },
  { code: "hu", name: "Hungarian", voiceCodes: ["hu"], direction: "ltr" },
  {
    code: "id",
    name: "Indonesian",
    voiceCodes: ["id", "in"],
    direction: "ltr",
  },
  { code: "ga", name: "Irish", voiceCodes: ["ga"], direction: "ltr" },
  { code: "it", name: "Italian", voiceCodes: ["it"], direction: "ltr" },
  { code: "ja", name: "Japanese", voiceCodes: ["ja"], direction: "ltr" },
  { code: "ko", name: "Korean", voiceCodes: ["ko"], direction: "ltr" },
  { code: "la", name: "Latin", voiceCodes: ["la"], direction: "ltr" },
  { code: "lv", name: "Latvian", voiceCodes: ["lv"], direction: "ltr" },
  { code: "lt", name: "Lithuanian", voiceCodes: ["lt"], direction: "ltr" },
  { code: "ms", name: "Malay", voiceCodes: ["ms"], direction: "ltr" },
  { code: "mt", name: "Maltese", voiceCodes: ["mt"], direction: "ltr" },
  { code: "nb", name: "Norwegian", voiceCodes: ["nb", "no"], direction: "ltr" },
  { code: "fa", name: "Persian", voiceCodes: ["fa"], direction: "rtl" },
  { code: "pl", name: "Polish", voiceCodes: ["pl"], direction: "ltr" },
  { code: "pt", name: "Portuguese", voiceCodes: ["pt"], direction: "ltr" },
  { code: "ro", name: "Romanian", voiceCodes: ["ro"], direction: "ltr" },
  { code: "ru", name: "Russian", voiceCodes: ["ru"], direction: "ltr" },
  { code: "sr", name: "Serbian", voiceCodes: ["sr"], direction: "ltr" },
  { code: "sk", name: "Slovak", voiceCodes: ["sk"], direction: "ltr" },
  { code: "sl", name: "Slovenian", voiceCodes: ["sl"], direction: "ltr" },
  { code: "es", name: "Spanish", voiceCodes: ["es"], direction: "ltr" },
  { code: "sw", name: "Swahili", voiceCodes: ["sw"], direction: "ltr" },
  { code: "sv", name: "Swedish", voiceCodes: ["sv"], direction: "ltr" },
  { code: "th", name: "Thai", voiceCodes: ["th"], direction: "ltr" },
  { code: "tr", name: "Turkish", voiceCodes: ["tr"], direction: "ltr" },
  { code: "uk", name: "Ukrainian", voiceCodes: ["uk"], direction: "ltr" },
  { code: "ur", name: "Urdu", voiceCodes: ["ur"], direction: "rtl" },
  { code: "vi", name: "Vietnamese", voiceCodes: ["vi"], direction: "ltr" },
] as const satisfies readonly Language[];

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export function languageName(code: LanguageCode): string {
  return LANGUAGES.find((language) => language.code === code)?.name ?? code;
}

/** Marks an element's text as being in a language, to spread on the element. */
export function inLanguage(code: LanguageCode) {
  const language = LANGUAGES.find((language) => language.code === code);
  return { lang: code, dir: language?.direction ?? "auto" };
}
