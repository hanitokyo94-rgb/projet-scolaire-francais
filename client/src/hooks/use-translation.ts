import { useState, useEffect } from "react";

export function useTranslation() {
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");

  useEffect(() => {
    const handleLangChange = (e: any) => {
      setLang(e?.detail?.lang || localStorage.getItem("ui-lang") || "en");
    };
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  const isAr = lang === "ar";
  
  const _ = (ar: string, en: string, fr?: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr || en;
    return en;
  };

  return { lang, isAr, _, setLang };
}
