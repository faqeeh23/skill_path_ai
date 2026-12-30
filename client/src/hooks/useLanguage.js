import { createContext, useContext } from "react";

export const translations = {
  en: (english) => english,
  ar: (english, arabic) => arabic ?? english,
};

export const LanguageContext = createContext({ language: "en", t: translations.en });

export function useLanguage() {
  return useContext(LanguageContext);
}
