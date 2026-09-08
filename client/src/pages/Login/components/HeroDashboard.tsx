import { motion } from "framer-motion";
import { CheckSquare, ArrowLeft, ArrowRight } from "lucide-react";
import { Activity, Bell, Bot, HelpCircle, LayoutDashboard, MessageSquare, Settings, Sparkles, Tag, Users } from "@/components/ui/glass-icons";
import { ORANGE } from "../constants";
const dashContainerVariants = {
  hidden: { opacity: 0, y: 40 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.8,
      delay: 0.4,
      ease: [0.25, 0.1, 0.25, 1] as const,
      staggerChildren: 0.1,
      delayChildren: 0.6,
    },
  },
};
const dashItemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1] as const },
  },
};
function SidebarItem({
  icon,
  label,
  active = false,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${active ? "bg-white/10 text-white font-medium" : "text-white/50 hover:text-white hover:bg-white/5"}`}
    >
      {" "}
      {icon} {label}{" "}
    </button>
  );
}
function LegendItem({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      {" "}
      <div className="flex items-center gap-2">
        {" "}
        <div className={`w-2 h-2 rounded-full ${color}`} />{" "}
        <span className="text-white/60">{label}</span>{" "}
      </div>{" "}
      <span className="font-medium">{value}</span>{" "}
    </div>
  );
}
export function HeroDashboard() {
  return (
    <motion.div
      variants={dashContainerVariants}
      initial="hidden"
      animate="show"
      className="w-full max-w-6xl mx-auto rounded-[40px] overflow-hidden border border-white/10 bg-white/5 backdrop-blur-2xl shadow-2xl flex flex-col md:flex-row text-white/90"
    >
      {" "}
      {/* ── Sidebar ── */}{" "}
      <aside className="w-56 border-r border-white/10 flex-col hidden lg:flex shrink-0 bg-white/[0.03] backdrop-blur-sm">
        {" "}
        {/* Server info */}{" "}
        <motion.div
          variants={dashItemVariants}
          className="p-4 border-b border-white/5"
        >
          {" "}
          <div className="flex items-center gap-2.5 mb-3">
            {" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0"
              style={{
                background: `${ORANGE}22`,
                border: `1px solid ${ORANGE}44`,
                color: ORANGE,
              }}
            >
              K
            </div>{" "}
            <div className="min-w-0">
              {" "}
              <p className="text-xs font-bold text-white truncate">
                KTAI - Test Server
              </p>{" "}
              <p
                className="text-[10px]"
                style={{ color: "rgba(255,255,255,0.3)" }}
              >
                Discord Server
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex items-center justify-between py-1.5 px-2.5 rounded-lg text-xs bg-white/5 border border-white/10">
            {" "}
            <div className="flex items-center gap-1.5">
              {" "}
              <div
                className="w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold"
                style={{ background: `${ORANGE}22`, color: ORANGE }}
              >
                K
              </div>{" "}
              <span className="text-[11px] font-medium text-white/70 truncate">
                KTAI - Test Server
              </span>{" "}
            </div>{" "}
            <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
              <path
                d="M1.5 3l2.5 2.5L6.5 3"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>{" "}
          </div>{" "}
        </motion.div>{" "}
        {/* GENERAL */}{" "}
        <motion.div variants={dashItemVariants} className="px-3 pt-4">
          {" "}
          <p
            className="text-[9px] font-semibold uppercase tracking-widest mb-1.5 px-2"
            style={{ color: "rgba(255,255,255,0.22)" }}
          >
            General
          </p>{" "}
          <nav className="space-y-0.5">
            {" "}
            {[
              {
                icon: <LayoutDashboard size={14} />,
                label: "Overview",
                active: true,
              },
              { icon: <Settings size={14} />, label: "Server Setup" },
              { icon: <Bot size={14} />, label: "Bot Profile" },
              { icon: <Sparkles size={14} />, label: "AI Character" },
              { icon: <Activity size={14} />, label: "Usage" },
              { icon: <Tag size={14} />, label: "Billing" },
            ].map((item, i) => (
              <motion.div key={i} variants={dashItemVariants}>
                {" "}
                <button
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[12px] transition-all ${item.active ? "font-semibold text-white" : "text-white/40 hover:text-white/70 hover:bg-white/5"}`}
                  style={
                    item.active
                      ? {
                          background: `${ORANGE}18`,
                          color: ORANGE,
                          borderLeft: `2px solid ${ORANGE}`,
                        }
                      : {}
                  }
                >
                  {" "}
                  <span style={item.active ? { color: ORANGE } : {}}>
                    {item.icon}
                  </span>{" "}
                  {item.label}{" "}
                </button>{" "}
              </motion.div>
            ))}{" "}
          </nav>{" "}
        </motion.div>{" "}
        {/* SECURITY */}{" "}
        <motion.div variants={dashItemVariants} className="px-3 pt-4">
          {" "}
          <p
            className="text-[9px] font-semibold uppercase tracking-widest mb-1.5 px-2"
            style={{ color: "rgba(255,255,255,0.22)" }}
          >
            Security
          </p>{" "}
          <nav className="space-y-0.5">
            {" "}
            {[
              { icon: <Bell size={14} />, label: "Dashboard Logs" },
              { icon: <MessageSquare size={14} />, label: "Server Logs" },
              { icon: <CheckSquare size={14} />, label: "Protection" },
              { icon: <ArrowLeft size={14} />, label: "Rollback" },
              { icon: <Users size={14} />, label: "Permissions" },
            ].map((item, i) => (
              <button
                key={i}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[12px] text-white/40 hover:text-white/70 hover:bg-white/5 transition-all"
              >
                {" "}
                {item.icon}
                {item.label}{" "}
              </button>
            ))}{" "}
          </nav>{" "}
        </motion.div>{" "}
        {/* ENGAGEMENT / sign out */}{" "}
        <motion.div
          variants={dashItemVariants}
          className="px-3 pt-4 mt-auto pb-4 border-t border-white/5"
        >
          {" "}
          <p
            className="text-[9px] font-semibold uppercase tracking-widest mb-1.5 px-2"
            style={{ color: "rgba(255,255,255,0.22)" }}
          >
            Engagement
          </p>{" "}
          <button className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[12px] text-red-400/60 hover:text-red-400 hover:bg-white/5 transition-all">
            {" "}
            <ArrowLeft size={14} /> Sign out{" "}
          </button>{" "}
        </motion.div>{" "}
      </aside>{" "}
      {/* ── Main Content ── */}{" "}
      <div className="flex-1 flex flex-col min-w-0">
        {" "}
        {/* Breadcrumb header */}{" "}
        <motion.header
          variants={dashItemVariants}
          className="h-10 border-b border-white/10 flex items-center px-5 shrink-0 gap-2 bg-white/[0.02]"
        >
          {" "}
          <button className="text-white/25 hover:text-white/50 transition-colors">
            <HelpCircle size={14} />
          </button>{" "}
          <span className="text-white/20 text-xs">/</span>{" "}
          <div className="flex items-center gap-1.5">
            {" "}
            <div
              className="w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold"
              style={{ background: `${ORANGE}22`, color: ORANGE }}
            >
              K
            </div>{" "}
            <span className="text-[11px] text-white/50 font-medium">
              KTAI - Test Server
            </span>{" "}
          </div>{" "}
          <span className="text-white/20 text-xs">/</span>{" "}
          <span className="text-[11px] text-white/80 font-semibold">
            Overview
          </span>{" "}
        </motion.header>{" "}
        {/* Content area */}{" "}
        <main className="flex-1 p-5 space-y-4 overflow-hidden">
          {" "}
          {/* Stat cards */}{" "}
          <motion.div
            variants={dashItemVariants}
            className="grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {" "}
            {[
              {
                label: "MEMBERS",
                value: "0",
                valueColor: "rgba(255,255,255,0.75)",
                iconBg: "rgba(255,255,255,0.06)",
                iconColor: "rgba(255,255,255,0.5)",
                Icon: Users,
              },
              {
                label: "JOINS",
                value: "3",
                valueColor: "#9ca3af",
                iconBg: "rgba(59,130,246,0.1)",
                iconColor: "#9ca3af",
                Icon: ArrowRight,
              },
              {
                label: "LEAVES",
                value: "0",
                valueColor: "#ef4444",
                iconBg: "rgba(239,68,68,0.1)",
                iconColor: "#ef4444",
                Icon: ArrowLeft,
              },
              {
                label: "MESSAGES TODAY",
                value: "93",
                valueColor: "#9ca3af",
                iconBg: "rgba(59,130,246,0.1)",
                iconColor: "#9ca3af",
                Icon: MessageSquare,
              },
            ].map((s, i) => (
              <motion.div
                key={i}
                variants={dashItemVariants}
                className="rounded-xl p-3.5 flex items-start justify-between bg-white/5 border border-white/10 hover:bg-white/[0.07] transition-colors"
              >
                {" "}
                <div>
                  {" "}
                  <p
                    className="text-[9px] font-semibold uppercase tracking-widest mb-2"
                    style={{ color: "rgba(255,255,255,0.3)" }}
                  >
                    {s.label}
                  </p>{" "}
                  <p
                    className="text-2xl font-bold"
                    style={{ color: s.valueColor }}
                  >
                    {s.value}
                  </p>{" "}
                </div>{" "}
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{
                    background: s.iconBg,
                    border: `1px solid ${s.iconColor}22`,
                  }}
                >
                  {" "}
                  <s.Icon size={14} style={{ color: s.iconColor }} />{" "}
                </div>{" "}
              </motion.div>
            ))}{" "}
          </motion.div>{" "}
          {/* Period selector */}{" "}
          <motion.div variants={dashItemVariants}>
            {" "}
            <button className="text-xs px-3 py-1.5 rounded-md font-medium bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 transition-colors">
              {" "}
              Last 7 days{" "}
            </button>{" "}
          </motion.div>{" "}
          {/* Activity charts */}{" "}
          <motion.div
            variants={dashItemVariants}
            className="grid grid-cols-5 gap-3"
          >
            {" "}
            {/* Area chart */}{" "}
            <div className="col-span-3 rounded-xl p-4 bg-white/5 border border-white/10">
              {" "}
              <p
                className="text-[9px] font-semibold uppercase tracking-widest mb-3"
                style={{ color: "rgba(255,255,255,0.3)" }}
              >
                ACTIVITY
              </p>{" "}
              <div className="relative" style={{ height: 100 }}>
                {" "}
                <svg
                  className="w-full h-full"
                  viewBox="0 0 300 100"
                  preserveAspectRatio="none"
                >
                  {" "}
                  <defs>
                    {" "}
                    <linearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
                      {" "}
                      <stop
                        offset="0%"
                        stopColor="#9ca3af"
                        stopOpacity="0.25"
                      />{" "}
                      <stop
                        offset="100%"
                        stopColor="#9ca3af"
                        stopOpacity="0"
                      />{" "}
                    </linearGradient>{" "}
                  </defs>{" "}
                  {[20, 40, 60, 80].map((y, i) => (
                    <line
                      key={i}
                      x1="0"
                      y1={y}
                      x2="300"
                      y2={y}
                      stroke="rgba(255,255,255,0.04)"
                      strokeWidth="1"
                    />
                  ))}{" "}
                  <motion.path
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 2, delay: 0.8 }}
                    d="M0,90 C30,88 60,82 90,70 C110,60 125,42 150,35 C170,28 195,32 215,42 C235,52 260,62 300,88"
                    fill="url(#areaGrad2)"
                    stroke="#9ca3af"
                    strokeWidth="1.5"
                  />{" "}
                </svg>{" "}
                <div className="flex justify-between mt-1">
                  {" "}
                  {[
                    "Jun 20",
                    "Jun 23",
                    "Jun 26",
                    "Jun 27",
                    "Jun 28",
                    "Jun 30",
                    "Jul 1",
                  ].map((l, i) => (
                    <span
                      key={i}
                      className="text-[8px]"
                      style={{ color: "rgba(255,255,255,0.22)" }}
                    >
                      {l}
                    </span>
                  ))}{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            {/* Bar chart */}{" "}
            <div className="col-span-2 rounded-xl p-4 bg-white/5 border border-white/10">
              {" "}
              <p
                className="text-[9px] font-semibold uppercase tracking-widest mb-3"
                style={{ color: "rgba(255,255,255,0.3)" }}
              >
                ACTIVITY
              </p>{" "}
              <div className="flex items-end gap-1" style={{ height: 90 }}>
                {" "}
                {[4, 2, 3, 7, 55, 22, 100].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col items-center gap-1"
                    style={{ height: "100%", justifyContent: "flex-end" }}
                  >
                    {" "}
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ duration: 0.7, delay: 0.9 + i * 0.08 }}
                      className="w-full rounded-t-sm"
                      style={{
                        background: "#10b981",
                        minHeight: h > 0 ? 2 : 0,
                      }}
                    />{" "}
                  </div>
                ))}{" "}
              </div>{" "}
              <div className="flex justify-between mt-1">
                {" "}
                {[
                  "Jun 20",
                  "Jun 23",
                  "Jun 26",
                  "Jun 27",
                  "Jun 28",
                  "Jun 30",
                  "Jul 1",
                ].map((l, i) => (
                  <span
                    key={i}
                    className="text-[7px]"
                    style={{ color: "rgba(255,255,255,0.22)" }}
                  >
                    {l.split(" ")[1]}
                  </span>
                ))}{" "}
              </div>{" "}
            </div>{" "}
          </motion.div>{" "}
          {/* Usage Logs */}{" "}
          <motion.div
            variants={dashItemVariants}
            className="rounded-xl p-4 bg-white/5 border border-white/10"
          >
            {" "}
            <p
              className="text-[9px] font-semibold uppercase tracking-widest mb-3"
              style={{ color: "rgba(255,255,255,0.3)" }}
            >
              USAGE LOGS
            </p>{" "}
            <div className="space-y-0">
              {" "}
              {[
                {
                  action: "إلى السيرفر rq9-دخل 0",
                  sub: "دخول عضو",
                  time: "6:40:35 PM",
                },
                {
                  action: "إلى السيرفر ttest دخل",
                  sub: "دخول عضو",
                  time: "5:21:14 PM",
                },
                {
                  action: "كان طلب edit_role_perms",
                  sub: "إجراء EDIT_ROLE_PERMS",
                  time: "7:24:44 PM",
                },
              ].map((log, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 py-2"
                  style={{
                    borderBottom:
                      i < 2 ? "1px solid rgba(255,255,255,0.04)" : "none",
                  }}
                >
                  {" "}
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    {" "}
                    <Bell
                      size={10}
                      style={{ color: "rgba(255,255,255,0.35)" }}
                    />{" "}
                  </div>{" "}
                  <div className="flex-1 min-w-0">
                    {" "}
                    <p className="text-[11px] font-medium text-white/75 truncate">
                      {log.action}
                    </p>{" "}
                    <p
                      className="text-[9px]"
                      style={{ color: "rgba(255,255,255,0.28)" }}
                    >
                      {log.sub}
                    </p>{" "}
                  </div>{" "}
                  <span
                    className="text-[9px] flex-shrink-0"
                    style={{ color: "rgba(255,255,255,0.28)" }}
                  >
                    {log.time}
                  </span>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </motion.div>{" "}
        </main>{" "}
      </div>{" "}
    </motion.div>
  );
}
