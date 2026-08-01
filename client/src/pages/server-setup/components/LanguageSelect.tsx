import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppTheme } from "@/lib/use-app-theme";
const ARABIC_LOCALES = [
  { value: "ar", label: "العربية (فصحى)", flag: "🌍" },
  { value: "ar-SA", label: "العربية (السعودية)", flag: "🇸🇦" },
  { value: "ar-AE", label: "العربية (الإمارات)", flag: "🇦🇪" },
  { value: "ar-KW", label: "العربية (الكويت)", flag: "🇰🇼" },
  { value: "ar-QA", label: "العربية (قطر)", flag: "🇶🇦" },
  { value: "ar-BH", label: "العربية (البحرين)", flag: "🇧🇭" },
  { value: "ar-OM", label: "العربية (عُمان)", flag: "🇴🇲" },
  { value: "ar-EG", label: "العربية (مصر)", flag: "🇪🇬" },
  { value: "ar-JO", label: "العربية (الأردن)", flag: "🇯🇴" },
  { value: "ar-LB", label: "العربية (لبنان)", flag: "🇱🇧" },
  { value: "ar-SY", label: "العربية (سوريا)", flag: "🇸🇾" },
  { value: "ar-IQ", label: "العربية (العراق)", flag: "🇮🇶" },
  { value: "ar-YE", label: "العربية (اليمن)", flag: "🇾🇪" },
  { value: "ar-LY", label: "العربية (ليبيا)", flag: "🇱🇾" },
  { value: "ar-TN", label: "العربية (تونس)", flag: "🇹🇳" },
  { value: "ar-DZ", label: "العربية (الجزائر)", flag: "🇩🇿" },
  { value: "ar-MA", label: "العربية (المغرب)", flag: "🇲🇦" },
  { value: "ar-SD", label: "العربية (السودان)", flag: "🇸🇩" },
];
const WORLD_LOCALES = [
  { value: "en", label: "English", flag: "🇺🇸" },
  { value: "fr", label: "Français", flag: "🇫🇷" },
  { value: "es", label: "Español", flag: "🇪🇸" },
  { value: "de", label: "Deutsch", flag: "🇩🇪" },
  { value: "it", label: "Italiano", flag: "🇮🇹" },
  { value: "pt", label: "Português", flag: "🇵🇹" },
  { value: "pt-BR", label: "Português (Brasil)", flag: "🇧🇷" },
  { value: "ru", label: "Русский", flag: "🇷🇺" },
  { value: "zh", label: "中文 (简体)", flag: "🇨🇳" },
  { value: "zh-TW", label: "中文 (繁體)", flag: "🇹🇼" },
  { value: "ja", label: "日本語", flag: "🇯🇵" },
  { value: "ko", label: "한국어", flag: "🇰🇷" },
  { value: "tr", label: "Türkçe", flag: "🇹🇷" },
  { value: "fa", label: "فارسی", flag: "🇮🇷" },
  { value: "hi", label: "हिन्दी", flag: "🇮🇳" },
  { value: "ur", label: "اردو", flag: "🇵🇰" },
  { value: "bn", label: "বাংলা", flag: "🇧🇩" },
  { value: "id", label: "Bahasa Indonesia", flag: "🇮🇩" },
  { value: "ms", label: "Bahasa Melayu", flag: "🇲🇾" },
  { value: "nl", label: "Nederlands", flag: "🇳🇱" },
  { value: "pl", label: "Polski", flag: "🇵🇱" },
  { value: "sv", label: "Svenska", flag: "🇸🇪" },
  { value: "no", label: "Norsk", flag: "🇳🇴" },
  { value: "da", label: "Dansk", flag: "🇩🇰" },
  { value: "fi", label: "Suomi", flag: "🇫🇮" },
  { value: "el", label: "Ελληνικά", flag: "🇬🇷" },
  { value: "he", label: "עברית", flag: "🇮🇱" },
  { value: "ro", label: "Română", flag: "🇷🇴" },
  { value: "cs", label: "Čeština", flag: "🇨🇿" },
  { value: "hu", label: "Magyar", flag: "🇭🇺" },
  { value: "th", label: "ภาษาไทย", flag: "🇹🇭" },
  { value: "vi", label: "Tiếng Việt", flag: "🇻🇳" },
  { value: "uk", label: "Українська", flag: "🇺🇦" },
  { value: "sw", label: "Kiswahili", flag: "🌍" },
  { value: "ku", label: "Kurdî (Kurmancî)", flag: "🏔️" },
  { value: "ku-CKB", label: "کوردی (سۆرانی)", flag: "🏔️" },
];
export function LanguageSelect({
  value,
  onChange,
  isAr,
}: {
  value: string;
  onChange: (v: string) => void;
  isAr: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  const triggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const triggerStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };
  return (
    <Select value={value} onValueChange={onChange}>
      {" "}
      <SelectTrigger className={triggerCls} style={triggerStyle}>
        {" "}
        <SelectValue
          placeholder={isAr ? "اختر اللغة" : "Select language"}
        />{" "}
      </SelectTrigger>{" "}
      <SelectContent
        style={{
          background: colors.card,
          borderColor: colors.border,
          color: colors.text,
          maxHeight: "320px",
          overflowY: "auto",
        }}
      >
        {" "}
        <div className="px-2 py-1 text-[10px] uppercase tracking-widest opacity-50 select-none">
          {isAr ? "الدول العربية" : "Arabic Countries"}
        </div>{" "}
        {ARABIC_LOCALES.map((l) => (
          <SelectItem key={l.value} value={l.value} className="py-2">
            {l.flag} {l.label}
          </SelectItem>
        ))}{" "}
        <div className="px-2 py-1 text-[10px] uppercase tracking-widest opacity-50 select-none mt-1">
          {isAr ? "لغات العالم" : "World Languages"}
        </div>{" "}
        {WORLD_LOCALES.map((l) => (
          <SelectItem key={l.value} value={l.value} className="py-2">
            {l.flag} {l.label}
          </SelectItem>
        ))}{" "}
      </SelectContent>{" "}
    </Select>
  );
}
