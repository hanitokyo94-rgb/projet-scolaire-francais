import { Check } from "lucide-react";
import { Bot, Send, Terminal, Ticket } from "@/components/ui/glass-icons";
import { ORANGE } from "../constants";
export function BotPreviewPlaceholder({
  label,
  aspect = "16/9",
}: {
  label: string;
  aspect?: string;
}) {
  const isAgent =
    label.toLowerCase().includes("agent") || label.includes("الوكيل");
  const isProtection =
    label.toLowerCase().includes("protection") || label.includes("الحماية");
  const isTickets =
    label.toLowerCase().includes("ticket") || label.includes("التذاكر");
  const isLevels =
    label.toLowerCase().includes("level") || label.includes("المستويات");
  const containerStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    borderRadius: 20,
    background: "#0A0A0C",
    border: "1px solid rgba(255,255,255,0.05)",
    overflow: "hidden",
    fontFamily: "Inter, system-ui, sans-serif",
    display: "flex",
    flexDirection: "column",
    aspectRatio: aspect === "auto" ? undefined : aspect,
  };
  if (isAgent) {
    return (
      <div style={containerStyle} className="text-right select-none" dir="rtl">
        {" "}
        <div style={{ display: "flex", height: "100%", width: "100%" }}>
          {" "}
          <div
            style={{
              width: "30%",
              background: "#070709",
              borderLeft: "1px solid rgba(255,255,255,0.05)",
              padding: 12,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {" "}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 6px 8px",
                borderBottom: "1px solid rgba(255,255,255,0.03)",
              }}
            >
              {" "}
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#10b981",
                }}
              />{" "}
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "rgba(255,255,255,0.3)",
                  letterSpacing: "0.1em",
                }}
              >
                سيرفر التجربة
              </span>{" "}
            </div>{" "}
            {["#عام", "#الأوامر", "#سجلات-الوكيل"].map((ch, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  borderRadius: 8,
                  fontSize: 12,
                  background:
                    idx === 1 ? "rgba(255,255,255,0.04)" : "transparent",
                  color: idx === 1 ? "#fff" : "rgba(255,255,255,0.4)",
                }}
              >
                {" "}
                <span style={{ color: "rgba(255,255,255,0.2)" }}>#</span>{" "}
                <span style={{ fontWeight: 500 }} className="truncate">
                  {ch.substring(1)}
                </span>{" "}
              </div>
            ))}{" "}
          </div>{" "}
          <div
            style={{
              flex: 1,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              background: "#0A0A0C",
            }}
          >
            {" "}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {" "}
              <div
                style={{ display: "flex", gap: 12, alignItems: "flex-start" }}
              >
                {" "}
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 11,
                    fontWeight: "bold",
                    color: "rgba(255,255,255,0.6)",
                  }}
                >
                  M
                </div>{" "}
                <div style={{ flex: 1 }}>
                  {" "}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    {" "}
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "rgba(255,255,255,0.8)",
                      }}
                    >
                      Malek
                    </span>{" "}
                    <span
                      style={{ fontSize: 9, color: "rgba(255,255,255,0.2)" }}
                    >
                      منذ ثانيتين
                    </span>{" "}
                  </div>{" "}
                  <div
                    style={{
                      fontSize: 12,
                      color: "rgba(255,255,255,0.75)",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.05)",
                      padding: "8px 12px",
                      borderRadius: "14px 0 14px 14px",
                      display: "inline-block",
                      maxWidth: "90%",
                      lineHeight: 1.6,
                    }}
                  >
                    {" "}
                    drox! ban @spammer for raiding{" "}
                  </div>{" "}
                </div>{" "}
              </div>{" "}
              <div
                style={{ display: "flex", gap: 12, alignItems: "flex-start" }}
              >
                {" "}
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background: "rgba(232,56,13,0.08)",
                    border: "1px solid rgba(232,56,13,0.18)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: ORANGE,
                  }}
                >
                  {" "}
                  <Bot className="w-4 h-4" />{" "}
                </div>{" "}
                <div style={{ flex: 1 }}>
                  {" "}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    {" "}
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      {" "}
                      Drox Bot{" "}
                      <span
                        style={{
                          fontSize: 8,
                          background: "rgba(232,56,13,0.15)",
                          color: ORANGE,
                          padding: "1px 4px",
                          borderRadius: 4,
                        }}
                      >
                        وكيل ذكي
                      </span>{" "}
                    </span>{" "}
                    <span
                      style={{ fontSize: 9, color: "rgba(255,255,255,0.2)" }}
                    >
                      الآن
                    </span>{" "}
                  </div>{" "}
                  <div
                    style={{
                      fontSize: 12,
                      color: ORANGE,
                      background: "rgba(232,56,13,0.03)",
                      border: "1px solid rgba(232,56,13,0.12)",
                      padding: "10px 14px",
                      borderRadius: "14px 0 14px 14px",
                      display: "inline-block",
                      maxWidth: "90%",
                      lineHeight: 1.6,
                    }}
                  >
                    {" "}
                    <div
                      style={{
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 4,
                        color: "#fff",
                      }}
                    >
                      {" "}
                      <Check
                        className="w-4 h-4 text-green-500"
                        strokeWidth={3}
                      />{" "}
                      تم حظر العضو @spammer بنجاح.{" "}
                    </div>{" "}
                    <div
                      style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}
                    >
                      تم تنظيف 42 رسالة مرسلة وحفظ السجل الفني.
                    </div>{" "}
                  </div>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <div style={{ position: "relative", marginTop: 12 }}>
              {" "}
              <div
                style={{
                  width: "100%",
                  background: "#08080A",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderRadius: 10,
                  padding: "8px 12px",
                  fontSize: 12,
                  color: "rgba(255,255,255,0.2)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                {" "}
                <span>اكتب أمراً للوكيل هنا...</span>{" "}
                <Send className="w-3.5 h-3.5 text-white/20" />{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
      </div>
    );
  }
  if (isProtection) {
    return (
      <div
        style={containerStyle}
        className="text-right p-4 select-none"
        dir="rtl"
      >
        {" "}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            paddingBottom: 10,
            marginBottom: 12,
          }}
        >
          {" "}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {" "}
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#10b981",
              }}
              className="animate-pulse"
            />{" "}
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "rgba(255,255,255,0.9)",
              }}
            >
              نظام الحماية والدرع النشط
            </span>{" "}
          </div>{" "}
          <span
            style={{
              fontSize: 9,
              fontWeight: 700,
              color: ORANGE,
              background: "rgba(232,56,13,0.08)",
              border: "1px solid rgba(232,56,13,0.18)",
              padding: "2px 8px",
              borderRadius: 999,
            }}
          >
            درع الحماية: فعال
          </span>{" "}
        </div>{" "}
        <div
          style={{
            flex: 1,
            background: "#070709",
            border: "1px solid rgba(255,255,255,0.05)",
            borderRadius: 12,
            padding: 12,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            fontFamily: "monospace",
            fontSize: 10,
            overflow: "hidden",
          }}
          dir="ltr"
          className="text-left"
        >
          {" "}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              borderBottom: "1px solid rgba(255,255,255,0.04)",
              paddingBottom: 6,
              marginBottom: 4,
              color: "rgba(255,255,255,0.25)",
            }}
          >
            {" "}
            <Terminal className="w-3.5 h-3.5" />{" "}
            <span>PROTECTION SHIELD SCAN LOGS</span>{" "}
          </div>{" "}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#f87171",
            }}
          >
            {" "}
            <span style={{ color: "rgba(255,255,255,0.15)" }}>
              [09:21:44]
            </span>{" "}
            <span
              style={{
                background: "rgba(248,113,113,0.08)",
                border: "1px solid rgba(248,113,113,0.18)",
                padding: "1px 4px",
                borderRadius: 4,
                fontSize: 8,
                fontWeight: "bold",
              }}
            >
              BLOCKED
            </span>{" "}
            <span>
              Suspicious spam account registration attempt blocked
            </span>{" "}
          </div>{" "}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#fbbf24",
            }}
          >
            {" "}
            <span style={{ color: "rgba(255,255,255,0.15)" }}>
              [09:21:40]
            </span>{" "}
            <span
              style={{
                background: "rgba(251,191,36,0.08)",
                border: "1px solid rgba(251,191,36,0.18)",
                padding: "1px 4px",
                borderRadius: 4,
                fontSize: 8,
                fontWeight: "bold",
              }}
            >
              WARN
            </span>{" "}
            <span>
              Malicious hyperlink detected in #general and auto-deleted
            </span>{" "}
          </div>{" "}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#34d399",
            }}
          >
            {" "}
            <span style={{ color: "rgba(255,255,255,0.15)" }}>
              [09:21:02]
            </span>{" "}
            <span
              style={{
                background: "rgba(52,211,153,0.08)",
                border: "1px solid rgba(52,211,153,0.18)",
                padding: "1px 4px",
                borderRadius: 4,
                fontSize: 8,
                fontWeight: "bold",
              }}
            >
              SECURED
            </span>{" "}
            <span>Anti-Raid verification challenge passed by @user</span>{" "}
          </div>{" "}
        </div>{" "}
      </div>
    );
  }
  if (isTickets) {
    return (
      <div style={containerStyle} className="text-right select-none" dir="rtl">
        {" "}
        <div
          style={{
            padding: 12,
            background: "#08080A",
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          {" "}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {" "}
            <Ticket className="w-4 h-4" style={{ color: ORANGE }} />{" "}
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "rgba(255,255,255,0.9)",
              }}
            >
              تذكرة دعم #0042
            </span>{" "}
          </div>{" "}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {" "}
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#eab308",
              }}
            />{" "}
            <span style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>
              قيد الانتظار
            </span>{" "}
          </div>{" "}
        </div>{" "}
        <div
          style={{
            flex: 1,
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            justifyContent: "center",
          }}
        >
          {" "}
          <div>
            {" "}
            <span
              style={{
                fontSize: 9,
                color: "rgba(255,255,255,0.2)",
                display: "block",
                marginBottom: 3,
              }}
            >
              المشرف المساعد (Drox AI)
            </span>{" "}
            <p
              style={{
                fontSize: 12,
                background: "rgba(232,56,13,0.03)",
                border: "1px solid rgba(232,56,13,0.08)",
                color: "rgba(255,255,255,0.8)",
                padding: "8px 12px",
                borderRadius: "14px 0 14px 14px",
                display: "inline-block",
                maxWidth: "85%",
                lineHeight: 1.5,
              }}
            >
              {" "}
              مرحباً بك! يرجى وصف المشكلة التي تواجهك وسيقوم الدعم الفني بالرد
              فوراً.{" "}
            </p>{" "}
          </div>{" "}
          <div style={{ textAlign: "left" }} dir="ltr">
            {" "}
            <span
              style={{
                fontSize: 9,
                color: "rgba(255,255,255,0.2)",
                display: "block",
                marginBottom: 3,
                textAlign: "left",
              }}
            >
              العضو (@user)
            </span>{" "}
            <p
              style={{
                fontSize: 12,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.05)",
                color: "rgba(255,255,255,0.8)",
                padding: "8px 12px",
                borderRadius: "14px 14px 14px 0",
                display: "inline-block",
                maxWidth: "85%",
                lineHeight: 1.5,
                textAlign: "right",
              }}
              dir="rtl"
            >
              {" "}
              لدي استفسار عن ربط الخادم الخارجي، هل يتوفر خيار الربط
              المباشر؟{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div
          style={{
            padding: 10,
            background: "#08080A",
            borderTop: "1px solid rgba(255,255,255,0.05)",
            display: "flex",
            gap: 8,
            justifyContent: "flex-end",
          }}
        >
          {" "}
          <button
            style={{
              padding: "5px 12px",
              borderRadius: 6,
              fontSize: 10,
              fontWeight: 700,
              background: "rgba(239,68,68,0.08)",
              border: "1px solid rgba(239,68,68,0.18)",
              color: "#f87171",
              cursor: "pointer",
            }}
          >
            إغلاق التذكرة
          </button>{" "}
          <button
            style={{
              padding: "5px 12px",
              borderRadius: 6,
              fontSize: 10,
              fontWeight: 700,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.6)",
              cursor: "pointer",
            }}
          >
            حفظ المحادثة
          </button>{" "}
        </div>{" "}
      </div>
    );
  }
  if (isLevels) {
    return (
      <div
        style={containerStyle}
        className="text-right p-4 select-none"
        dir="rtl"
      >
        {" "}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            paddingBottom: 10,
            marginBottom: 12,
          }}
        >
          {" "}
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: "rgba(255,255,255,0.9)",
            }}
          >
            لوحة متصدري السيرفر
          </span>{" "}
          <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>
            محدثة
          </span>{" "}
        </div>{" "}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            justifyContent: "center",
          }}
        >
          {" "}
          {[
            {
              rank: 1,
              name: "عبدالرحمن",
              lvl: 42,
              color: "linear-gradient(135deg, #f59e0b, #d97706)",
              xp: 90,
            },
            {
              rank: 2,
              name: "يوسف",
              lvl: 38,
              color: "linear-gradient(135deg, #94a3b8, #475569)",
              xp: 75,
            },
            {
              rank: 3,
              name: "ريان",
              lvl: 35,
              color: "linear-gradient(135deg, #b45309, #78350f)",
              xp: 55,
            },
          ].map((u) => (
            <div
              key={u.rank}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "rgba(255,255,255,0.015)",
                border: "1px solid rgba(255,255,255,0.04)",
                padding: "8px 12px",
                borderRadius: 12,
              }}
            >
              {" "}
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {" "}
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 10,
                    fontWeight: "bold",
                    background: u.color,
                    color: "#fff",
                  }}
                >
                  {u.rank}
                </div>{" "}
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "rgba(255,255,255,0.8)",
                  }}
                >
                  {u.name}
                </span>{" "}
              </div>{" "}
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {" "}
                <div
                  style={{
                    width: 60,
                    height: 4,
                    borderRadius: 2,
                    background: "rgba(255,255,255,0.04)",
                    overflow: "hidden",
                  }}
                >
                  {" "}
                  <div
                    style={{
                      height: "100%",
                      background: ORANGE,
                      width: `${u.xp}%`,
                      borderRadius: 2,
                    }}
                  />{" "}
                </div>{" "}
                <span style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>
                  مستوى <b style={{ color: ORANGE }}>{u.lvl}</b>
                </span>{" "}
              </div>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>
    );
  }
  return (
    <div
      className="w-full rounded-2xl flex flex-col items-center justify-center gap-3 select-none"
      style={{
        aspectRatio: aspect === "auto" ? "1.6/9" : aspect,
        background: "#0D0D0F",
        border: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      {" "}
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center"
        style={{
          background: "rgba(232,56,13,0.1)",
          border: "1px solid rgba(232,56,13,0.18)",
        }}
      >
        {" "}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#E8380D"
          strokeWidth="2"
        >
          {" "}
          <rect x="3" y="3" width="18" height="18" rx="3" />{" "}
          <path d="M3 9h18M9 21V9" />{" "}
        </svg>{" "}
      </div>{" "}
      <span
        style={{
          color: "rgba(255,255,255,0.18)",
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.06em",
        }}
      >
        {label}
      </span>{" "}
    </div>
  );
}
