import { useState, useEffect, useCallback } from "react";
import en from "../locales/en.json";
import ar from "../locales/ar.json";
import fr from "../locales/fr.json";

const dicts: Record<string, Record<string, string>> = { en, ar, fr };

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
  
  const t = useCallback((key: string, vars?: Record<string, any>) => {
    let text = dicts[lang]?.[key] || dicts["en"]?.[key] || key;
    
    if (vars) {
      Object.keys(vars).forEach(v => {
        // Replace {var} with the corresponding value
        text = text.replace(new RegExp(`\\{${v}\\}`, 'g'), String(vars[v]));
      });
    }
    return text;
  }, [lang]);

  const _ = useCallback((arStr: string, enStr?: string, frStr?: string) => {
    if (lang === "ar") return arStr;
    if (lang === "fr") return frStr || enStr || arStr;
    return enStr || arStr;
  }, [lang]);

  return { lang, isAr, t, _, setLang };
}
