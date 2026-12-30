import { useLanguage } from "../../hooks/useLanguage";

export default function LanguageToggle() {
  const { language, setLanguage } = useLanguage();
  const next = language === "ar" ? "en" : "ar";
  return (
    <button type="button" className="sp-icon-button language-toggle" lang={next}
      aria-label={next === "ar" ? "ع · العربية" : "EN · English"}
      onClick={() => setLanguage(next)}>
      {next === "ar" ? "ع" : "EN"}
    </button>
  );
}
