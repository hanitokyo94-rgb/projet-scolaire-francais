import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { Globe, Languages, Sparkles } from "@/components/ui/glass-icons";
import { TextureButton as Button } from "@/components/ui/texture-button";
export function TranslationAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isArabic, setIsArabic] = useState(
    () => localStorage.getItem("ui-lang") === "ar",
  );
  useEffect(() => {
    if (isArabic) {
      document.documentElement.setAttribute("dir", "rtl");
      document.body.classList.add("rtl-mode");
    } else {
      document.documentElement.setAttribute("dir", "ltr");
      document.body.classList.remove("rtl-mode");
    }
    localStorage.setItem("ui-lang", isArabic ? "ar" : "en");
    window.dispatchEvent(
      new CustomEvent("lang-change", {
        detail: { lang: isArabic ? "ar" : "en" },
      }),
    );
  }, [isArabic]);
  const toggleLang = () => {
    setIsTranslating(true);
    setTimeout(() => {
      setIsArabic(!isArabic);
      setIsTranslating(false);
      setIsOpen(false);
    }, 800);
  };
  return (
    <div className="relative">
      {" "}
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleLang}
        disabled={isTranslating}
        className="h-6 w-6 text-white/50 hover:text-white bg-transparent border-none no-default-hover-elevate no-default-active-elevate p-0"
        title={isArabic ? "Switch to English" : "التحويل للعربية"}
      >
        {" "}
        {isTranslating ? (
          <div className="w-3 h-3 border border-white/20 border-t-white rounded-full animate-spin" />
        ) : (
          <Globe className="w-3.5 h-3.5" />
        )}{" "}
      </Button>{" "}
    </div>
  );
}
