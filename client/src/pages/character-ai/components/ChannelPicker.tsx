import { useState } from "react";
import type { AppColors } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check, X } from "lucide-react";
import { Hash } from "@/components/ui/glass-icons";
import { ORANGE } from "../constants";
export default function ChannelPicker({
  channels,
  selected,
  onChange,
  isDark,
  colors,
  isAr,
}: {
  channels: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  isDark: boolean;
  colors: AppColors;
  isAr: boolean;
}) {
  const [open, setOpen] = useState(false);
  const toggle = (id: string) =>
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  const selectedChannels = channels.filter((c) => selected.includes(c.id));
  return (
    <div className="relative">
      {" "}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[48px] rounded-[10px] px-4 py-3 text-sm flex items-center justify-between gap-2 transition-all"
        style={{
          background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
          border: `1px solid ${open ? ORANGE + "80" : colors.border}`,
          color: colors.text,
        }}
      >
        {" "}
        <div className="flex flex-wrap gap-1.5 flex-1">
          {" "}
          {selectedChannels.length === 0 ? (
            <span style={{ color: colors.sub }}>
              {isAr ? "اختر قنوات..." : "Select channels..."}
            </span>
          ) : (
            selectedChannels.map((c) => (
              <span
                key={c.id}
                className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium"
                style={{ background: ORANGE + "20", color: ORANGE }}
              >
                {" "}
                <Hash className="w-3 h-3" />
                {c.name}{" "}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(c.id);
                  }}
                  className="ml-0.5 hover:opacity-70"
                >
                  <X className="w-3 h-3" />
                </button>{" "}
              </span>
            ))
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
            className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50 max-h-52 overflow-y-auto"
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
            }}
          >
            {" "}
            {channels.length === 0 ? (
              <p
                className="p-3 text-sm text-center"
                style={{ color: colors.sub }}
              >
                {isAr ? "لا توجد قنوات" : "No channels found"}
              </p>
            ) : (
              channels.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggle(c.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-all"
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
                  <span
                    className="w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all"
                    style={{
                      background: selected.includes(c.id)
                        ? ORANGE
                        : "transparent",
                      borderColor: selected.includes(c.id)
                        ? ORANGE
                        : colors.border,
                    }}
                  >
                    {" "}
                    {selected.includes(c.id) && (
                      <Check className="w-3 h-3 text-white" />
                    )}{" "}
                  </span>{" "}
                  <Hash
                    className="w-3.5 h-3.5 flex-shrink-0"
                    style={{ color: colors.sub }}
                  />{" "}
                  <span className="truncate">{c.name}</span>{" "}
                </button>
              ))
            )}{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
