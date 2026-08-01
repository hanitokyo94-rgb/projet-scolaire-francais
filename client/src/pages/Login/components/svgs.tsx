import { ORANGE } from "../constants";
export function AgentChatSVG() {
  return (
    <svg
      viewBox="0 0 320 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      <rect
        x="16"
        y="12"
        width="288"
        height="176"
        rx="16"
        fill="rgba(255,255,255,0.07)"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1"
      />{" "}
      <rect
        x="16"
        y="12"
        width="288"
        height="32"
        rx="16"
        fill="rgba(255,255,255,0.05)"
      />{" "}
      <rect
        x="16"
        y="32"
        width="288"
        height="12"
        fill="rgba(255,255,255,0.05)"
      />{" "}
      <circle cx="32" cy="28" r="5" fill="rgba(255,255,255,0.15)" />{" "}
      <rect
        x="100"
        y="20"
        width="120"
        height="16"
        rx="8"
        fill="rgba(255,255,255,0.07)"
      />{" "}
      <text
        x="160"
        y="32"
        fill="rgba(255,255,255,0.3)"
        fontSize="8"
        textAnchor="middle"
        fontFamily="system-ui"
        fontWeight="600"
      >
        Drox Agent
      </text>{" "}
      <rect
        x="120"
        y="56"
        width="170"
        height="26"
        rx="13"
        fill="rgba(255,255,255,0.1)"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth="1"
      />{" "}
      <text
        x="136"
        y="73"
        fill="rgba(255,255,255,0.65)"
        fontSize="9"
        fontFamily="system-ui"
      >
        أضف رول Moderator لـ Ahmed
      </text>{" "}
      <circle
        cx="32"
        cy="108"
        r="10"
        fill={ORANGE}
        fillOpacity="0.2"
        stroke={ORANGE}
        strokeWidth="1"
      />{" "}
      <text
        x="32"
        y="112"
        fill={ORANGE}
        fontSize="8"
        textAnchor="middle"
        fontFamily="system-ui"
        fontWeight="700"
      >
        D
      </text>{" "}
      <rect
        x="48"
        y="94"
        width="180"
        height="42"
        rx="12"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth="1"
      />{" "}
      <rect
        x="58"
        y="102"
        width="100"
        height="6"
        rx="3"
        fill="rgba(255,255,255,0.2)"
      />{" "}
      <rect
        x="58"
        y="114"
        width="140"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.1)"
      />{" "}
      <rect
        x="58"
        y="124"
        width="80"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.08)"
      />{" "}
      <rect
        x="48"
        y="146"
        width="110"
        height="22"
        rx="11"
        fill={ORANGE}
        fillOpacity="0.15"
        stroke={ORANGE}
        strokeWidth="1"
      />{" "}
      <circle cx="66" cy="157" r="4" fill={ORANGE} fillOpacity="0.6" />{" "}
      <text
        x="76"
        y="161"
        fill={ORANGE}
        fontSize="8"
        fontFamily="system-ui"
        fontWeight="600"
      >
        تم إضافة الرول ✓
      </text>{" "}
    </svg>
  );
}
export function DiscordBotSVG() {
  return (
    <svg
      viewBox="0 0 300 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      <rect
        x="12"
        y="12"
        width="52"
        height="176"
        rx="12"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth="1"
      />{" "}
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          cx="38"
          cy={32 + i * 36}
          r="14"
          fill={i === 0 ? "#5865F2" : "rgba(255,255,255,0.06)"}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
        />
      ))}{" "}
      <rect
        x="72"
        y="12"
        width="216"
        height="176"
        rx="12"
        fill="rgba(255,255,255,0.04)"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="1"
      />{" "}
      <rect
        x="84"
        y="22"
        width="80"
        height="10"
        rx="5"
        fill="rgba(255,255,255,0.15)"
      />{" "}
      <rect
        x="84"
        y="38"
        width="120"
        height="6"
        rx="3"
        fill="rgba(255,255,255,0.06)"
      />{" "}
      <circle cx="90" cy="72" r="8" fill="rgba(255,255,255,0.1)" />{" "}
      <rect
        x="104"
        y="65"
        width="90"
        height="6"
        rx="3"
        fill="rgba(255,255,255,0.2)"
      />{" "}
      <rect
        x="104"
        y="76"
        width="140"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.08)"
      />{" "}
      <circle cx="90" cy="106" r="8" fill={ORANGE} fillOpacity="0.3" />{" "}
      <text
        x="90"
        y="110"
        fill={ORANGE}
        fontSize="7"
        textAnchor="middle"
        fontWeight="700"
      >
        D
      </text>{" "}
      <rect
        x="104"
        y="98"
        width="60"
        height="6"
        rx="3"
        fill={ORANGE}
        fillOpacity="0.5"
      />{" "}
      <rect
        x="104"
        y="109"
        width="150"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.12)"
      />{" "}
      <rect
        x="104"
        y="119"
        width="110"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.08)"
      />{" "}
      <rect
        x="84"
        y="156"
        width="192"
        height="22"
        rx="11"
        fill="rgba(255,255,255,0.05)"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth="1"
      />{" "}
      <text
        x="96"
        y="171"
        fill="rgba(255,255,255,0.2)"
        fontSize="9"
        fontFamily="system-ui"
      >
        /أضف-رول @user Moderator
      </text>{" "}
      <circle cx="268" cy="167" r="8" fill={ORANGE} />{" "}
      <path d="M264 167 l5-3 0 6z" fill="white" />{" "}
    </svg>
  );
}
export function ProtectionSVG() {
  return (
    <svg
      viewBox="0 0 300 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      <rect
        x="10"
        y="10"
        width="280"
        height="180"
        rx="16"
        fill="rgba(0,0,0,0.05)"
        stroke="rgba(0,0,0,0.08)"
        strokeWidth="1"
      />{" "}
      <rect
        x="10"
        y="10"
        width="280"
        height="28"
        rx="16"
        fill="rgba(0,0,0,0.04)"
      />{" "}
      <rect x="10" y="28" width="280" height="12" fill="rgba(0,0,0,0.04)" />{" "}
      <text
        x="26"
        y="29"
        fill="rgba(0,0,0,0.4)"
        fontSize="9"
        fontFamily="system-ui"
        fontWeight="600"
      >
        سجل الحماية
      </text>{" "}
      <circle cx="262" cy="24" r="6" fill="#22c55e" fillOpacity="0.85" />{" "}
      <text
        x="262"
        y="27"
        fill="white"
        fontSize="7"
        textAnchor="middle"
        fontWeight="700"
      >
        ✓
      </text>{" "}
      {/* Shield */}{" "}
      <path
        d="M150 52 l30 12 0 26 c0 22 -14 34 -30 42 c-16 -8 -30 -20 -30 -42 l0 -26 z"
        fill={ORANGE}
        fillOpacity="0.12"
        stroke={ORANGE}
        strokeWidth="1.5"
      />{" "}
      <path
        d="M140 92 l7 8 14 -16"
        stroke={ORANGE}
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />{" "}
      {/* Log entry */}{" "}
      <rect
        x="22"
        y="150"
        width="256"
        height="30"
        rx="8"
        fill="rgba(0,0,0,0.04)"
      />{" "}
      <circle cx="38" cy="165" r="5" fill="#E53E3E" fillOpacity="0.8" />{" "}
      <text
        x="50"
        y="162"
        fill="rgba(0,0,0,0.55)"
        fontSize="8"
        fontFamily="system-ui"
        fontWeight="600"
      >
        حظر سبام · إزالة رابط مشبوه
      </text>{" "}
      <text
        x="50"
        y="173"
        fill="rgba(0,0,0,0.3)"
        fontSize="7"
        fontFamily="system-ui"
      >
        الحماية نشطة · 0 تهديدات الآن
      </text>{" "}
    </svg>
  );
}
export function TicketsSVG() {
  return (
    <svg
      viewBox="0 0 300 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      <rect
        x="14"
        y="14"
        width="272"
        height="172"
        rx="16"
        fill="rgba(255,255,255,0.08)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1"
      />{" "}
      <rect
        x="14"
        y="14"
        width="272"
        height="30"
        rx="16"
        fill="rgba(255,255,255,0.06)"
      />{" "}
      <rect
        x="14"
        y="30"
        width="272"
        height="14"
        fill="rgba(255,255,255,0.06)"
      />{" "}
      <text
        x="30"
        y="33"
        fill="rgba(255,255,255,0.7)"
        fontSize="9"
        fontFamily="system-ui"
        fontWeight="600"
      >
        نظام التذاكر
      </text>{" "}
      {/* Open ticket card */}{" "}
      <rect
        x="26"
        y="56"
        width="248"
        height="40"
        rx="10"
        fill="rgba(255,255,255,0.1)"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1"
      />{" "}
      <circle cx="46" cy="76" r="9" fill="rgba(255,255,255,0.2)" />{" "}
      <text
        x="46"
        y="80"
        fill="white"
        fontSize="9"
        textAnchor="middle"
        fontWeight="700"
      >
        A
      </text>{" "}
      <rect
        x="62"
        y="66"
        width="90"
        height="6"
        rx="3"
        fill="rgba(255,255,255,0.45)"
      />{" "}
      <rect
        x="62"
        y="78"
        width="140"
        height="5"
        rx="2.5"
        fill="rgba(255,255,255,0.2)"
      />{" "}
      <rect
        x="226"
        y="68"
        width="40"
        height="16"
        rx="8"
        fill="white"
        fillOpacity="0.9"
      />{" "}
      <text
        x="246"
        y="80"
        fill={ORANGE}
        fontSize="8"
        textAnchor="middle"
        fontFamily="system-ui"
        fontWeight="700"
      >
        مفتوح
      </text>{" "}
      {/* Buttons row */}{" "}
      {["استلام", "إغلاق", "أرشفة"].map((b, i) => (
        <g key={b}>
          {" "}
          <rect
            x={26 + i * 84}
            y="110"
            width="76"
            height="26"
            rx="13"
            fill="rgba(255,255,255,0.14)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1"
          />{" "}
          <text
            x={64 + i * 84}
            y="127"
            fill="white"
            fontSize="9"
            textAnchor="middle"
            fontFamily="system-ui"
            fontWeight="600"
          >
            {b}
          </text>{" "}
        </g>
      ))}{" "}
      {/* Transcript line */}{" "}
      <rect
        x="26"
        y="150"
        width="248"
        height="24"
        rx="8"
        fill="rgba(255,255,255,0.08)"
      />{" "}
      <circle cx="42" cy="162" r="4" fill="white" fillOpacity="0.7" />{" "}
      <text
        x="54"
        y="166"
        fill="rgba(255,255,255,0.65)"
        fontSize="8"
        fontFamily="system-ui"
      >
        حفظ نسخة المحادثة تلقائياً ✓
      </text>{" "}
    </svg>
  );
}
export function LevelsSVG() {
  return (
    <svg
      viewBox="0 0 300 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      <rect
        x="12"
        y="12"
        width="276"
        height="176"
        rx="16"
        fill="rgba(0,0,0,0.05)"
        stroke="rgba(0,0,0,0.08)"
        strokeWidth="1"
      />{" "}
      <rect
        x="12"
        y="12"
        width="276"
        height="28"
        rx="16"
        fill="rgba(0,0,0,0.04)"
      />{" "}
      <rect x="12" y="28" width="276" height="12" fill="rgba(0,0,0,0.04)" />{" "}
      <text
        x="28"
        y="29"
        fill="rgba(0,0,0,0.4)"
        fontSize="9"
        fontFamily="system-ui"
        fontWeight="600"
      >
        لوحة المتصدرين
      </text>{" "}
      {[
        { rank: "1", w: 230, lvl: "Lv 42", medal: "#F59E0B" },
        { rank: "2", w: 180, lvl: "Lv 37", medal: "#9CA3AF" },
        { rank: "3", w: 140, lvl: "Lv 29", medal: "#B45309" },
        { rank: "4", w: 110, lvl: "Lv 21", medal: "rgba(0,0,0,0.15)" },
      ].map((r, i) => (
        <g key={i}>
          {" "}
          <circle
            cx="30"
            cy={62 + i * 32}
            r="9"
            fill={r.medal}
            fillOpacity={i < 3 ? 0.9 : 0.5}
          />{" "}
          <text
            x="30"
            y={66 + i * 32}
            fill={i < 3 ? "white" : "rgba(0,0,0,0.4)"}
            fontSize="9"
            textAnchor="middle"
            fontWeight="700"
          >
            {r.rank}
          </text>{" "}
          <circle cx="52" cy={62 + i * 32} r="8" fill="rgba(0,0,0,0.08)" />{" "}
          <rect
            x="66"
            y={56 + i * 32}
            width={r.w * 0.5}
            height="12"
            rx="6"
            fill={ORANGE}
            fillOpacity={0.18 + (3 - i) * 0.06}
          />{" "}
          <rect
            x="66"
            y={56 + i * 32}
            width={r.w * 0.5}
            height="12"
            rx="6"
            fill="none"
            stroke={ORANGE}
            strokeWidth="0.8"
            strokeOpacity="0.3"
          />{" "}
          <text
            x="72"
            y={65 + i * 32}
            fill="rgba(0,0,0,0.5)"
            fontSize="7.5"
            fontFamily="system-ui"
            fontWeight="600"
          >
            {r.lvl}
          </text>{" "}
        </g>
      ))}{" "}
    </svg>
  );
}
