import { useState } from "react";
import type { AppColors } from "@/lib/use-app-theme";
import { ChevronDown, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ORANGE } from "../constants";
import ProviderIcon from "./ProviderIcon";
const PROVIDER_LABEL: Record<string, string> = {
  openai: "OpenAI",
  claude: "Anthropic",
  gemini: "Google",
  grok: "xAI",
  deepseek: "DeepSeek",
  meta: "Meta",
  mistral: "Mistral AI",
  qwen: "Alibaba Qwen",
  moonshot: "Moonshot AI",
  minimax: "MiniMax",
  glm: "ZhipuAI",
  kwaipilot: "KwaiPilot",
  flux: "Black Forest Labs",
  stability: "Stability AI",
};
export default function ModelSelect({
  models,
  selected,
  onChange,
  isDark,
  colors,
  placeholder,
  isAr,
}: {
  models: any[];
  selected: string;
  onChange: (id: string) => void;
  isDark: boolean;
  colors: AppColors;
  placeholder?: string;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedModel = models.find((m) => m.id === selected);
  const filtered = search.trim()
    ? models.filter(
        (m) =>
          m.name.toLowerCase().includes(search.toLowerCase()) ||
          m.id.toLowerCase().includes(search.toLowerCase()) ||
          (m.provider || "").toLowerCase().includes(search.toLowerCase()),
      )
    : models;
  const grouped: Record<string, any[]> = {};
  filtered.forEach((m) => {
    const p = m.provider || "other";
    if (!grouped[p]) grouped[p] = [];
    grouped[p].push(m);
  });
  return (
    <div className="relative">
      {" "}
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setSearch("");
        }}
        className="w-full min-h-[48px] rounded-[10px] px-4 py-3 text-sm flex items-center justify-between gap-3 transition-all"
        style={{
          background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
          border: `1px solid ${open ? ORANGE + "80" : colors.border}`,
          color: colors.text,
        }}
      >
        {" "}
        <div className="flex items-center gap-2.5 min-w-0">
          {" "}
          {selectedModel ? (
            <>
              {" "}
              <ProviderIcon provider={selectedModel.provider} size={16} />{" "}
              <span className="truncate">{selectedModel.name}</span>{" "}
            </>
          ) : (
            <span style={{ color: colors.sub }}>
              {placeholder || (isAr ? "اختر موديل..." : "Select model...")}
            </span>
          )}{" "}
        </div>{" "}
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform"
          style={{
            color: colors.sub,
            transform: open ? "rotate(180deg)" : "rotate(0)",
          }}
        />{" "}
      </button>{" "}
      <AnimatePresence>
        {" "}
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50"
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
            }}
          >
            {" "}
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? "بحث..." : "Search..."}
              className="w-full px-4 py-3 text-xs outline-none border-b"
              style={{
                background: "transparent",
                color: colors.text,
                borderColor: colors.border,
              }}
              onClick={(e) => e.stopPropagation()}
            />{" "}
            <div className="max-h-60 overflow-y-auto">
              {" "}
              {Object.entries(grouped).length === 0 ? (
                <p
                  className="p-4 text-xs text-center"
                  style={{ color: colors.sub }}
                >
                  {isAr ? "لا توجد نتائج" : "No results"}
                </p>
              ) : (
                Object.entries(grouped).map(([provider, ms]) => (
                  <div key={provider}>
                    {" "}
                    <p
                      className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider"
                      style={{
                        color: colors.sub,
                        background: isDark
                          ? "rgba(255,255,255,0.02)"
                          : "rgba(0,0,0,0.02)",
                      }}
                    >
                      {" "}
                      {PROVIDER_LABEL[provider] || provider}{" "}
                    </p>{" "}
                    {ms.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onChange(m.id);
                          setOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-all"
                        style={{ color: colors.text }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = isDark
                            ? "rgba(255,255,255,0.04)"
                            : "#F5F0EB")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = "transparent")
                        }
                      >
                        {" "}
                        <ProviderIcon provider={m.provider} size={14} />{" "}
                        <span className="flex-1 truncate">{m.name}</span>{" "}
                        {selected === m.id && (
                          <Check
                            className="w-3.5 h-3.5"
                            style={{ color: ORANGE }}
                          />
                        )}{" "}
                      </button>
                    ))}{" "}
                  </div>
                ))
              )}{" "}
            </div>{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
