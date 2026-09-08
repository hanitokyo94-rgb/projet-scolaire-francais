import { useState, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Plus, Minus } from "lucide-react";
import { BarChart2, BookOpen, Bot, FileCode, MessageSquare, Shield, Star, Ticket, UserPlus } from "@/components/ui/glass-icons";
import { ORANGE, DARK } from "../constants";
function MenuSection({
  title,
  children,
  defaultOpen = false,
  isAr = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
      {" "}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between py-5 px-5 ${isAr ? "text-right" : "text-left"}`}
      >
        {" "}
        <span className="text-2xl font-bold tracking-tight">{title}</span>{" "}
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{
            background: open ? DARK : "rgba(0,0,0,0.07)",
            color: open ? "white" : DARK,
          }}
        >
          {" "}
          {open ? (
            <Minus className="w-4 h-4" />
          ) : (
            <Plus className="w-4 h-4" />
          )}{" "}
        </span>{" "}
      </button>{" "}
      <AnimatePresence initial={false}>
        {" "}
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            {" "}
            <div className="pb-5">{children}</div>{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
function MenuItem({
  icon,
  title,
  desc,
  onClick,
  isAr = false,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick?: () => void;
  isAr?: boolean;
}) {
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-5 py-3 ${isAr ? "text-right" : "text-left"} transition-colors active:bg-black/5`}
    >
      {" "}
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: "rgba(0,0,0,0.06)" }}
      >
        {icon}
      </div>{" "}
      <div className="flex-1 min-w-0">
        {" "}
        <p className="font-semibold text-base flex items-center gap-1">
          {title} <ForwardIcon className="w-3.5 h-3.5 opacity-40" />
        </p>{" "}
        <p className="text-sm opacity-50 truncate">{desc}</p>{" "}
      </div>{" "}
    </button>
  );
}
function SimpleLink({
  label,
  onClick,
  isAr = false,
}: {
  label: string;
  onClick?: () => void;
  isAr?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`block w-full ${isAr ? "text-right" : "text-left"} px-5 py-2 text-base opacity-60 hover:opacity-100 transition-opacity`}
    >
      {" "}
      {label}{" "}
    </button>
  );
}
export default function FullScreenMenu({
  onLogin,
  loading,
  onClose,
  onDocsPage,
  onDocsAgent,
  onDocsPro,
  isAr = false,
  authenticated = false,
  onDashboard,
}: {
  onLogin: () => void;
  loading: boolean;
  onClose: () => void;
  onDocsPage: () => void;
  onDocsAgent: () => void;
  onDocsPro: () => void;
  isAr?: boolean;
  authenticated?: boolean;
  onDashboard?: () => void;
}) {
  return (
    <div className="flex flex-col flex-1">
      {" "}
      <div className="flex-1">
        {" "}
        <MenuSection title="الوكيل الذكي" defaultOpen>
          {" "}
          <MenuItem
            icon={
              <UserPlus
                className="w-5 h-5"
                style={{ color: "rgba(255,255,255,0.7)" }}
              />
            }
            title="أضف البوت لسيرفرك"
            desc="أضف Drox مباشرةً إلى Discord"
            onClick={() =>
              window.open(
                "https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot",
                "_blank",
              )
            }
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<MessageSquare className="w-5 h-5 opacity-60" />}
            title="وكيل السيرفر"
            desc="أوامر تتحوّل إلى إجراءات فعلية"
            onClick={authenticated ? onDashboard : onLogin}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<Bot className="w-5 h-5 opacity-60" />}
            title="إدارة بالكلام"
            desc="أدوار، أعضاء، قنوات — كل شيء بالكلام"
            onClick={authenticated ? onDashboard : onLogin}
            isAr={isAr}
          />{" "}
        </MenuSection>{" "}
        <MenuSection title="الأنظمة">
          {" "}
          <MenuItem
            icon={
              <Shield
                className="w-5 h-5"
                style={{ color: "rgba(255,255,255,0.7)" }}
              />
            }
            title="نظام الحماية"
            desc="حماية ذكية من السبام والروابط المشبوهة"
            onClick={authenticated ? onDashboard : onLogin}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<Ticket className="w-5 h-5" style={{ color: "#5865F2" }} />}
            title="نظام التذاكر"
            desc="دعم منظّم بأزرار وحفظ المحادثات"
            onClick={authenticated ? onDashboard : onLogin}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<BarChart2 className="w-5 h-5 opacity-60" />}
            title="المستويات والترحيب"
            desc="نقاط خبرة، متصدرون، وأدوار تلقائية"
            onClick={authenticated ? onDashboard : onLogin}
            isAr={isAr}
          />{" "}
        </MenuSection>{" "}
        <MenuSection title="Drox Docs">
          {" "}
          <MenuItem
            icon={
              <BookOpen
                className="w-5 h-5"
                style={{ color: "rgba(255,255,255,0.7)" }}
              />
            }
            title="Docs page"
            desc="صفحة المستندات الكاملة"
            onClick={onDocsPage}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<Bot className="w-5 h-5 opacity-60" />}
            title="دليل الوكيل الذكي"
            desc="شرح كامل لأوامر وكيل السيرفر"
            onClick={onDocsAgent}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<Star className="w-5 h-5 opacity-60" />}
            title="نظام الاشتراكات"
            desc="الفرق بين المجاني وPRO وكيف تفعّل"
            onClick={onDocsPro}
            isAr={isAr}
          />{" "}
          <MenuItem
            icon={<FileCode className="w-5 h-5 opacity-60" />}
            title="جميع المميزات"
            desc="دليل أنظمة البوت الكاملة"
            onClick={onDocsPage}
            isAr={isAr}
          />{" "}
        </MenuSection>{" "}
        <div className="px-5 pt-6 pb-2">
          {" "}
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-3">
            روابط سريعة
          </p>{" "}
          <SimpleLink label="الأسعار" onClick={onClose} isAr={isAr} />{" "}
          <SimpleLink label="المدونة" onClick={onClose} isAr={isAr} />{" "}
          <SimpleLink label="الدعم" onClick={onClose} isAr={isAr} />{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="sticky bottom-0 px-5 py-4 flex gap-3"
        style={{
          background: "#0F0F11",
          borderTop: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {" "}
        {authenticated ? (
          <button
            onClick={onDashboard}
            className="flex-1 py-3 rounded-full font-semibold text-sm transition-all active:scale-95"
            style={{ background: "#FFFFFF", color: "#000000" }}
          >
            {" "}
            لوحة التحكم{" "}
          </button>
        ) : (
          <>
            {" "}
            <button
              onClick={onLogin}
              disabled={loading}
              className="flex-1 py-3 rounded-full font-semibold text-sm transition-all active:scale-95 disabled:opacity-60"
              style={{ background: "#FFFFFF", color: "#000000" }}
            >
              {" "}
              {loading ? "جارٍ التحميل..." : "تسجيل الدخول بـ Discord"}{" "}
            </button>{" "}
            <button
              onClick={onLogin}
              className="px-5 py-3 rounded-full font-semibold text-sm"
              style={{ background: "rgba(255,255,255,0.08)", color: "white" }}
            >
              {" "}
              ابدأ مجاناً{" "}
            </button>{" "}
          </>
        )}{" "}
      </div>{" "}
    </div>
  );
}
