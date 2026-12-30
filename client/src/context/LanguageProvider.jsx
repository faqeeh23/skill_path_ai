import { useLayoutEffect, useState } from "react";
import { LanguageContext, translations } from "../hooks/useLanguage";

export default function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => document.documentElement.lang === "ar" ? "ar" : "en");

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("language", language);
    } catch {
      // Keep the language in memory if storage is disabled.
    }
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: translations[language] }}>
      {children}
    </LanguageContext.Provider>
  );
}
