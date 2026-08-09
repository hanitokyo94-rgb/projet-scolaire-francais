import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { MessageSquare, Palette } from "lucide-react";
import { O } from "../constants";
export function Card({
  children,
  accent,
  ...etc
}: {
  children: React.ReactNode;
  accent?: boolean;
  [key: string]: any;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative rounded-2xl overflow-hidden transition-all duration-200 hover:shadow-md"
      style={{
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--card-border))",
        boxShadow: accent
          ? `0 1px 3px rgba(0,0,0,0.04), inset 0 2px 0 0 ${O}`
          : "0 1px 3px rgba(0,0,0,0.04)",
      }}
      {...etc}
    >
      {children}
    </motion.div>
  );
}
export function Hdr({
  icon: Icon,
  title,
  right,
}: {
  icon: any;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center justify-between px-5 py-3.5 border-b"
      style={{ borderColor: "hsl(var(--card-border))" }}
    >
      {" "}
      <div className="flex items-center gap-2.5">
        {" "}
        <div
          className="p-1.5 rounded-lg shrink-0"
          style={{ background: `${O}12` }}
        >
          {" "}
          <Icon className="w-3.5 h-3.5" style={{ color: O }} />{" "}
        </div>{" "}
        <h3 className="text-sm font-semibold">{title}</h3>{" "}
      </div>{" "}
      {right}{" "}
    </div>
  );
}
export function TRow({
  icon: Icon,
  label,
  desc,
  checked,
  onChange,
  isAr: isArProp,
}: {
  icon: any;
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  isAr?: boolean;
}) {
  return (
    <div
      className="flex items-center justify-between px-5 py-3.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
      onClick={() => onChange(!checked)}
    >
      {" "}
      <div
        className={`flex items-center gap-3 min-w-0 ${isArProp ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <div
          className="p-1.5 rounded-lg shrink-0"
          style={{ background: `${O}10` }}
        >
          {" "}
          <Icon className="w-3.5 h-3.5" style={{ color: O }} />{" "}
        </div>{" "}
        <div className="min-w-0">
          {" "}
          <div className="text-sm font-medium truncate">{label}</div>{" "}
          {desc && (
            <div
              className="text-[11px] leading-tight mt-0.5"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >
              {desc}
            </div>
          )}{" "}
        </div>{" "}
      </div>{" "}
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        className="data-[state=checked]:bg-[#ffffff] shrink-0 ml-3 rtl:mr-3 rtl:ml-0"
        onClick={(e) => e.stopPropagation()}
      />{" "}
    </div>
  );
}
export function Inp({ ...props }: any) {
  return (
    <input
      className="w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-[#ffffff]/20 focus:border-[#ffffff]/40"
      {...props}
    />
  );
}
export function TA({ ...props }: any) {
  return (
    <textarea
      className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none resize-none transition-all focus:ring-2 focus:ring-[#ffffff]/20 focus:border-[#ffffff]/40"
      {...props}
    />
  );
}
export function TT({
  value,
  onChange,
  color,
}: {
  value: "text" | "embed";
  onChange: (v: "text" | "embed") => void;
  color: string;
}) {
  return (
    <div
      className="flex rounded-xl overflow-hidden p-0.5"
      style={{
        background: "hsl(var(--background))",
        border: "1px solid hsl(var(--card-border))",
      }}
    >
      {" "}
      {(["text", "embed"] as const).map((item) => (
        <button
          key={item}
          onClick={() => onChange(item)}
          className="flex-1 py-2 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 rounded-[10px]"
          style={{
            background: value === item ? color : "transparent",
            color: value === item ? "white" : "hsl(var(--muted-foreground))",
            boxShadow: value === item ? `0 1px 4px ${color}40` : "none",
          }}
        >
          {" "}
          {item === "text" ? (
            <MessageSquare className="w-3 h-3" />
          ) : (
            <Palette className="w-3 h-3" />
          )}{" "}
          {item === "text" ? "نصي" : "مضمن"}{" "}
        </button>
      ))}{" "}
    </div>
  );
}
export function Vars({
  isAr: isArProp,
  onSelect,
}: {
  isAr?: boolean;
  onSelect?: (v: string) => void;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 text-[10px] ${isArProp ? "flex-row-reverse" : ""}`}
      style={{ color: "hsl(var(--muted-foreground))" }}
    >
      {" "}
      <span className="opacity-50">
        {isArProp ? "المتغيرات (اضغط للنسخ):" : "Variables (click to copy):"}
      </span>{" "}
      {["{user}", "{server}", "{tag}", "{count}"].map((v) => (
        <code
          key={v}
          onClick={() => onSelect?.(v)}
          className="px-1.5 py-0.5 rounded-md font-mono text-[9px] cursor-pointer hover:bg-[#ffffff]/20 active:scale-95 transition-all select-none"
          style={{ background: `${O}10`, color: O }}
        >
          {v}
        </code>
      ))}{" "}
    </div>
  );
}
export function EP({
  color,
  title,
  description,
  thumbnail,
  footer,
  isDark,
  isAr: isArProp,
}: {
  color: string;
  title: string;
  description: string;
  thumbnail?: string;
  footer?: string;
  isDark: boolean;
  isAr?: boolean;
}) {
  const bg = isDark ? "#2b2d31" : "#f2f3f5";
  const txt = isDark ? "#dbdee1" : "#313338";
  const muted = isDark ? "#949ba4" : "#5e6778";
  const subtle = isDark ? "#3f4147" : "#e0e1e5";
  return (
    <div
      className="relative rounded-lg overflow-hidden"
      style={{
        background: bg,
        border: `1px solid ${subtle}`,
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
      }}
    >
      {" "}
      <div
        className={`absolute top-2.5 ${isArProp ? "left-2.5" : "right-2.5"}`}
        style={{ zIndex: 10 }}
      >
        {" "}
        <span className="text-[8px] font-bold tracking-wide uppercase px-1.5 py-0.5 rounded bg-gray-500/10 text-gray-500 dark:bg-gray-400/20 dark:text-gray-400">
          Components V2
        </span>{" "}
      </div>{" "}
      <div
        className="flex"
        style={{ flexDirection: isArProp ? "row-reverse" : "row" }}
      >
        {" "}
        <div
          className="w-[4px] shrink-0"
          style={{
            background: color,
            borderRadius: isArProp ? "0 2px 0 0" : "2px 0 0 0",
          }}
        />{" "}
        <div className={`flex-1 p-3.5 min-w-0 ${isArProp ? "pl-24" : "pr-24"}`}>
          {" "}
          {thumbnail && (
            <img
              src={thumbnail}
              alt=""
              className={`w-16 h-16 rounded-lg object-cover ring-1 ring-black/10 ${isArProp ? "float-left mr-3 ml-0" : "float-right ml-3 mr-0"}`}
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          )}{" "}
          <div className="flex items-center gap-2 mb-2">
            {" "}
            <span
              className="text-[9px] font-bold tracking-wide uppercase px-1.5 py-0.5 rounded"
              style={{ background: `${color}18`, color }}
            >
              BOT
            </span>{" "}
            <span className="text-[10px]" style={{ color: muted }}>
              — Today at{" "}
              {new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>{" "}
          </div>{" "}
          {title && (
            <h2
              className="text-base font-bold leading-snug mb-1.5"
              style={{ color: txt }}
            >
              {title}
            </h2>
          )}{" "}
          {description && (
            <p
              className="text-[13px] leading-relaxed whitespace-pre-wrap"
              style={{ color: muted }}
            >
              {description}
            </p>
          )}{" "}
          {footer && (
            <>
              {" "}
              <div
                className="h-px my-2.5"
                style={{ background: subtle }}
              />{" "}
              <div className="flex items-center gap-2">
                {" "}
                <p
                  className="text-[11px] leading-tight"
                  style={{ color: muted }}
                >
                  {footer}
                </p>{" "}
              </div>{" "}
            </>
          )}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
export function CP({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div
      className="flex items-center gap-2 h-10 px-3 rounded-xl transition-all focus-within:ring-2 focus-within:ring-[#ffffff]/20"
      style={{
        background: "hsl(var(--background))",
        border: "1px solid hsl(var(--card-border))",
      }}
    >
      {" "}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent shrink-0 p-0"
      />{" "}
      <span
        className="text-[11px] font-mono"
        style={{ color: "hsl(var(--muted-foreground))" }}
      >
        {value}
      </span>{" "}
    </div>
  );
}
