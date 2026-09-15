import { useState, useEffect } from "react";
import { AtSign, Bell, Calendar, CreditCard, LogOut, Mail, Server, Shield, Tag, User, Volume2 } from "@/components/ui/glass-icons";
import { getSession, clearSession } from "@/lib/auth";
import {
  cl,
  ACCENT,
  Divider,
  SectionLabel,
  ToggleSwitch,
} from "./SharedComponents";
export function ProfileTab({
  isDark,
  session,
}: {
  isDark: boolean;
  session: any;
}) {
  const user = session?.user;
  const initials =
    user?.username
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const avatarSrc =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
      : undefined;
  const rows = [
    {
      icon: <User className="w-3.5 h-3.5" />,
      label: "Username",
      value: user?.username || "—",
    },
    {
      icon: <AtSign className="w-3.5 h-3.5" />,
      label: "Email",
      value: user?.email || "—",
    },
    {
      icon: <Tag className="w-3.5 h-3.5" />,
      label: "Discord ID",
      value: user?.discordId || "—",
    },
    {
      icon: <Calendar className="w-3.5 h-3.5" />,
      label: "Member since",
      value: user?.createdAt
        ? new Date(user.createdAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })
        : "—",
    },
  ];
  return (
    <div>
      {" "}
      <div className="flex items-center gap-4 mb-6">
        {" "}
        <div
          className="w-16 h-16 rounded-full overflow-hidden shrink-0 ring-2"
          style={{ borderColor: ACCENT, boxShadow: `0 0 0 3px ${ACCENT}22` }}
        >
          {" "}
          {avatarSrc ? (
            <img src={avatarSrc} className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-lg font-bold"
              style={{
                background: cl(isDark, "#F2F2F7", "#3A3A3C"),
                color: ACCENT,
              }}
            >
              {initials}
            </div>
          )}{" "}
        </div>{" "}
        <div className="min-w-0">
          {" "}
          <div
            className="text-lg font-bold"
            style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
          >
            {user?.globalName || user?.username || "User"}
          </div>{" "}
          {user?.email && (
            <div className="text-[13px] mt-0.5" style={{ color: "#8E8E93" }}>
              {user.email}
            </div>
          )}{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}
      >
        {" "}
        {rows.map((r, i) => (
          <div key={r.label}>
            {" "}
            <div className="flex items-center gap-3 px-4 py-3">
              {" "}
              <span style={{ color: "#8E8E93" }}>{r.icon}</span>{" "}
              <span className="text-[13px]" style={{ color: "#8E8E93" }}>
                {r.label}
              </span>{" "}
              <span
                className="ml-auto text-[13px] font-medium truncate max-w-[180px]"
                style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
              >
                {r.value}
              </span>{" "}
            </div>{" "}
            {i < rows.length - 1 && (
              <div
                className="h-px mx-4"
                style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }}
              />
            )}{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
export function NotificationTab({ isDark }: { isDark: boolean }) {
  const [email, setEmail] = useState("");
  const [notifs, setNotifs] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("notif-prefs") || "{}");
    } catch {
      return {};
    }
  });
  useEffect(() => {
    const session = getSession();
    if (session?.user?.email) setEmail(session.user.email);
    // Load the SERVER-saved notification prefs (source of truth) — the local
    // copy only seeds the initial state until the request resolves.
    const token = session?.token;
    if (token) {
      fetch("/api/user/preferences", {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.notifPrefs && typeof data.notifPrefs === "object") {
            setNotifs((prev) => ({ ...prev, ...data.notifPrefs }));
            localStorage.setItem("notif-prefs", JSON.stringify({ ...JSON.parse(localStorage.getItem("notif-prefs") || "{}"), ...data.notifPrefs }));
          }
        })
        .catch(() => {});
    }
  }, []);
  const toggleNotif = (key: string) => {
    const next = { ...notifs, [key]: !notifs[key] };
    setNotifs(next);
    localStorage.setItem("notif-prefs", JSON.stringify(next));
    const session = getSession();
    if (session?.token) {
      fetch("/api/user/preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ notifPrefs: next }),
      }).catch(() => {});
    }
  };
  const items = [
    {
      key: "updates",
      icon: <Bell className="w-4 h-4" />,
      label: "Updates & Product News",
      desc: "New features, improvements, and product announcements",
    },
    {
      key: "billing",
      icon: <CreditCard className="w-4 h-4" />,
      label: "Subscription & Billing",
      desc: "Payment confirmations, renewal reminders, and invoices",
    },
    {
      key: "security",
      icon: <Shield className="w-4 h-4" />,
      label: "Security Alerts",
      desc: "Login alerts, password changes, and suspicious activity",
    },
    {
      key: "server",
      icon: <Server className="w-4 h-4" />,
      label: "Server Activity",
      desc: "Bot status changes, downtime alerts, and usage reports",
    },
    {
      key: "marketing",
      icon: <Volume2 className="w-4 h-4" />,
      label: "Marketing & Promotions",
      desc: "Special offers, discounts, and community events",
    },
  ];
  return (
    <div className="space-y-5">
      {" "}
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl"
        style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}
      >
        {" "}
        <Mail className="w-5 h-5 shrink-0" style={{ color: ACCENT }} />{" "}
        <div className="min-w-0">
          {" "}
          <div
            className="text-[13px] font-medium"
            style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
          >
            Email notifications sent to
          </div>{" "}
          <div className="text-[13px] truncate" style={{ color: "#8E8E93" }}>
            {email || "No email on file"}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <Divider isDark={isDark} />{" "}
      <SectionLabel
        title="Notification Preferences"
        subtitle="Choose which updates you'd like to receive"
        isDark={isDark}
      />{" "}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}
      >
        {" "}
        {items.map((item, i) => (
          <div key={item.key}>
            {" "}
            <div className="flex items-center gap-3 px-4 py-3">
              {" "}
              <span className="shrink-0" style={{ color: "#8E8E93" }}>
                {item.icon}
              </span>{" "}
              <div className="flex-1 min-w-0">
                {" "}
                <div
                  className="text-[14px] font-medium"
                  style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
                >
                  {item.label}
                </div>{" "}
                <div
                  className="text-[11px] mt-0.5"
                  style={{ color: "#8E8E93" }}
                >
                  {item.desc}
                </div>{" "}
              </div>{" "}
              <ToggleSwitch
                enabled={!!notifs[item.key]}
                onChange={() => toggleNotif(item.key)}
                isDark={isDark}
              />{" "}
            </div>{" "}
            {i < items.length - 1 && (
              <div
                className="h-px mx-4"
                style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }}
              />
            )}{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
export function AccountTab({
  isDark,
  session,
}: {
  isDark: boolean;
  session: any;
}) {
  const user = session?.user;
  const handleSignOut = () => {
    clearSession();
    window.location.href = "/home";
  };
  return (
    <div className="space-y-5">
      {" "}
      <SectionLabel
        title="Account Details"
        subtitle="Your account information"
        isDark={isDark}
      />{" "}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}
      >
        {" "}
        <div className="px-4 py-3">
          {" "}
          <div className="flex items-center gap-3 mb-3">
            {" "}
            <User
              className="w-4 h-4 shrink-0"
              style={{ color: "#8E8E93" }}
            />{" "}
            <div className="min-w-0">
              {" "}
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>
                Username
              </div>{" "}
              <div
                className="text-[14px] font-medium"
                style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
              >
                {user?.username || "—"}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div
            className="h-px"
            style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }}
          />{" "}
          <div className="flex items-center gap-3 mt-3">
            {" "}
            <Mail
              className="w-4 h-4 shrink-0"
              style={{ color: "#8E8E93" }}
            />{" "}
            <div className="min-w-0">
              {" "}
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>
                Email
              </div>{" "}
              <div
                className="text-[14px] font-medium"
                style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
              >
                {user?.email || "—"}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div
            className="h-px mt-3"
            style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }}
          />{" "}
          <div className="flex items-center gap-3 mt-3">
            {" "}
            <Calendar
              className="w-4 h-4 shrink-0"
              style={{ color: "#8E8E93" }}
            />{" "}
            <div className="min-w-0">
              {" "}
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>
                Member since
              </div>{" "}
              <div
                className="text-[14px] font-medium"
                style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
              >
                {" "}
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "—"}{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <Divider isDark={isDark} />{" "}
      <SectionLabel title="Actions" isDark={isDark} />{" "}
      <button
        onClick={handleSignOut}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-[15px] transition-all active:scale-[0.98]"
        style={{ background: "rgba(255,59,48,0.10)", color: "#FF3B30" }}
      >
        {" "}
        <LogOut className="w-4 h-4" /> Sign Out{" "}
      </button>{" "}
    </div>
  );
}
