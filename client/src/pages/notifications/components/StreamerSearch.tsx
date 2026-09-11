import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
import { AtSign, Search, Users } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
interface StreamerResult {
  id: string;
  name: string;
  avatar: string;
  handle: string;
  followerCount: number;
  platform: string;
}
interface Props {
  platform: string;
  onSelect: (streamer: StreamerResult) => void;
  isDark: boolean;
  lang?: string;
  /** Page accent color (brand) for the manual-add button. */
  accentColor?: string;
  /** Display name used in the manual-entry copy. */
  platformName?: string;
}
export default function StreamerSearch({
  platform,
  onSelect,
  isDark,
  lang = "en",
  accentColor = "#53FC18",
  platformName = platform,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StreamerResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualHandle, setManualHandle] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setShowResults(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const doSearch = async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    setIsSearching(true);
    setError(null);
    setManualMode(false);
    try {
      const r = await api.get(
        `/notifications/${platform}/search?q=${encodeURIComponent(q)}`,
      );
      const data = r.data;
      if (Array.isArray(data)) {
        setResults(data);
      } else {
        setResults(data.results || []);
        if (data.error === "manual_entry") {
          setManualMode(true);
          setError(null);
        } else if (data.error) {
          setError(data.error);
        }
      }
      setShowResults(true);
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };
  const handleChange = (val: string) => {
    setQuery(val);
    setError(null);
    setManualMode(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => doSearch(val), 400);
  };
  const submitManual = () => {
    const slug = manualHandle.trim().replace(/^@/, "");
    if (!slug) return;
    onSelect({
      id: platform + "_" + slug,
      name: slug,
      avatar: "",
      handle: slug,
      followerCount: 0,
      platform,
    });
    setManualHandle("");
    setQuery("");
    setManualMode(false);
  };
  const formatCount = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return String(n);
  };
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  return (
    <div ref={ref} className="relative">
      {" "}
      {!manualMode ? (
        <div className="relative">
          {" "}
          <Search
            className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
            style={{ color: mutedColor }}
          />{" "}
          <input
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            onFocus={() => results.length > 0 && setShowResults(true)}
            placeholder={
              lang === "ar"
                ? `ابحث في ${platformName} أو الصق رابط...`
                : `Search ${platformName} or paste link...`
            }
            className="w-full h-11 rounded-2xl ps-10 pe-4 text-sm outline-none transition-all duration-200"
            style={{
              background: inputBg,
              border: `1px solid ${borderColor}`,
              color: textColor,
            }}
          />{" "}
          {isSearching && (
            <Loader2
              className="absolute end-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin"
              style={{ color: mutedColor }}
            />
          )}{" "}
        </div>
      ) : (
        <div className="space-y-2">
          {" "}
          <p className="text-xs font-medium" style={{ color: mutedColor }}>
            {" "}
            {lang === "ar"
              ? `${platformName} لا يوفر بحثاً مباشراً عبر API — أدخل المعرف يدوياً:`
              : `${platformName} has no API search — enter the handle manually:`}{" "}
          </p>{" "}
          <div className="flex gap-2">
            {" "}
            <div className="relative flex-1">
              {" "}
              <AtSign
                className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                style={{ color: mutedColor }}
              />{" "}
              <input
                value={manualHandle}
                onChange={(e) => setManualHandle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitManual()}
                placeholder={
                  lang === "ar"
                    ? "اسم القناة (بدون @)"
                    : "Channel name (without @)"
                }
                className="w-full h-10 rounded-xl ps-10 pe-4 text-sm outline-none"
                style={{
                  background: inputBg,
                  border: `1px solid ${borderColor}`,
                  color: textColor,
                }}
              />{" "}
            </div>{" "}
            <button
              onClick={submitManual}
              className="h-10 px-4 rounded-xl text-white text-sm font-semibold transition-all active:scale-95"
              style={{ background: accentColor }}
            >
              {" "}
              {lang === "ar" ? "إضافة" : "Add"}{" "}
            </button>{" "}
          </div>{" "}
        </div>
      )}{" "}
      {error && (
        <div
          className="mt-2 px-4 py-2.5 rounded-xl text-sm"
          style={{
            background: "rgba(255,59,48,0.1)",
            color: "#FF3B30",
            border: "1px solid rgba(255,59,48,0.2)",
          }}
        >
          {" "}
          {error}{" "}
        </div>
      )}{" "}
      <AnimatePresence>
        {" "}
        {showResults && results.length > 0 && !manualMode && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 mt-1.5 rounded-2xl overflow-hidden z-50 shadow-2xl"
            style={{
              background: isDark ? "#1C1C1E" : "#FFFFFF",
              border: `1px solid ${borderColor}`,
              boxShadow: isDark
                ? "0 16px 48px rgba(0,0,0,0.5)"
                : "0 16px 48px rgba(0,0,0,0.12)",
            }}
          >
            {" "}
            {results.map((item, i) => (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item);
                  setShowResults(false);
                  setQuery("");
                  setResults([]);
                  setError(null);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 transition-all duration-150 hover:bg-black/5"
                style={{
                  color: textColor,
                  borderTopWidth: i > 0 ? 1 : 0,
                  borderTopStyle: "solid",
                  borderTopColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
                }}
              >
                {" "}
                {item.avatar ? (
                  <img
                    src={item.avatar}
                    alt=""
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                    style={{ border: `1px solid ${borderColor}` }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-sm font-bold"
                    style={{
                      border: `1px solid ${borderColor}`,
                      color: mutedColor,
                      background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                    }}
                  >
                    {(item.name || "?").trim().charAt(0).toUpperCase()}
                  </div>
                )}{" "}
                <div className="flex-1 text-start min-w-0">
                  {" "}
                  <p className="text-sm font-semibold truncate">
                    {item.name}
                  </p>{" "}
                  <p className="text-xs truncate" style={{ color: mutedColor }}>
                    {" "}
                    @{item.handle}{" "}
                  </p>{" "}
                </div>{" "}
                {item.followerCount > 0 && (
                  <div
                    className="flex items-center gap-1 text-xs"
                    style={{ color: mutedColor }}
                  >
                    {" "}
                    <Users className="w-3 h-3" />{" "}
                    {formatCount(item.followerCount)}{" "}
                  </div>
                )}{" "}
              </button>
            ))}{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
