import { ORANGE } from "../constants";
function BaseSVG({ isDark, children }: { isDark: boolean; children: any }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <svg
      viewBox="0 0 320 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {" "}
      {children}{" "}
    </svg>
  );
}
export function IllustrationSpeed({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      {[0, 1, 2, 3, 4].map((i) => (
        <line
          key={`h${i}`}
          x1="20"
          y1={30 + i * 36}
          x2="300"
          y2={30 + i * 36}
          stroke={stroke}
          strokeOpacity="0.05"
          strokeWidth="1"
        />
      ))}{" "}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line
          key={`v${i}`}
          x1={20 + i * 46}
          y1="20"
          x2={20 + i * 46}
          y2="175"
          stroke={stroke}
          strokeOpacity="0.05"
          strokeWidth="1"
        />
      ))}{" "}
      <rect
        x="40"
        y="110"
        width="60"
        height="52"
        rx="6"
        fill={stroke}
        fillOpacity="0.05"
        stroke={stroke}
        strokeOpacity="0.12"
        strokeWidth="1"
      />{" "}
      <rect
        x="40"
        y="140"
        width="60"
        height="22"
        rx="4"
        fill={stroke}
        fillOpacity="0.10"
      />{" "}
      <text
        x="70"
        y="105"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.3"
        fontSize="10"
        fontFamily="monospace"
      >
        10
      </text>{" "}
      <text
        x="70"
        y="178"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.2"
        fontSize="9"
        fontFamily="monospace"
      >
        FREE
      </text>{" "}
      <rect
        x="180"
        y="48"
        width="100"
        height="114"
        rx="6"
        fill={ORANGE}
        fillOpacity="0.08"
        stroke={ORANGE}
        strokeOpacity="0.4"
        strokeWidth="1.5"
      />{" "}
      <rect
        x="180"
        y="48"
        width="100"
        height="114"
        rx="6"
        fill={ORANGE}
        fillOpacity="0.06"
      />{" "}
      <text
        x="230"
        y="43"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="13"
        fontWeight="700"
        fontFamily="monospace"
      >
        100
      </text>{" "}
      <text
        x="230"
        y="178"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.6"
        fontSize="9"
        fontFamily="monospace"
      >
        PRO
      </text>{" "}
      <path
        d="M115 135 L170 105"
        stroke={ORANGE}
        strokeOpacity="0.3"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />{" "}
      <polygon
        points="170,100 175,110 162,108"
        fill={ORANGE}
        fillOpacity="0.3"
      />{" "}
      <path
        d="M228 70 L218 92 L226 92 L218 115 L240 88 L231 88 Z"
        fill={ORANGE}
        fillOpacity="0.85"
      />{" "}
      <rect
        x="118"
        y="88"
        width="44"
        height="22"
        rx="11"
        fill={ORANGE}
        fillOpacity="0.10"
        stroke={ORANGE}
        strokeOpacity="0.25"
        strokeWidth="1"
      />{" "}
      <text
        x="140"
        y="103"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        10×
      </text>{" "}
    </BaseSVG>
  );
}
export function IllustrationImage({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      <rect
        x="60"
        y="30"
        width="200"
        height="140"
        rx="12"
        fill={stroke}
        fillOpacity="0.04"
        stroke={stroke}
        strokeOpacity="0.15"
        strokeWidth="1.5"
      />{" "}
      <rect
        x="75"
        y="45"
        width="170"
        height="95"
        rx="6"
        fill={stroke}
        fillOpacity="0.03"
      />{" "}
      <path
        d="M75 120 L120 80 L155 108 L185 72 L245 120 Z"
        fill={ORANGE}
        fillOpacity="0.08"
      />{" "}
      <circle
        cx="200"
        cy="65"
        r="14"
        fill={stroke}
        fillOpacity="0.06"
        stroke={stroke}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      <rect
        x="75"
        y="55"
        width="170"
        height="2"
        rx="1"
        fill={ORANGE}
        fillOpacity="0.5"
      />{" "}
      <rect
        x="75"
        y="72"
        width="140"
        height="1.5"
        rx="1"
        fill={stroke}
        fillOpacity="0.15"
      />{" "}
      <rect
        x="75"
        y="89"
        width="155"
        height="1.5"
        rx="1"
        fill={stroke}
        fillOpacity="0.10"
      />{" "}
      <path
        d="M75 45 L75 58 M75 45 L90 45"
        stroke={ORANGE}
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />{" "}
      <path
        d="M245 45 L245 58 M245 45 L230 45"
        stroke={ORANGE}
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />{" "}
      <path
        d="M75 140 L75 127 M75 140 L90 140"
        stroke={ORANGE}
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />{" "}
      <path
        d="M245 140 L245 127 M245 140 L230 140"
        stroke={ORANGE}
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />{" "}
      <rect
        x="80"
        y="150"
        width="70"
        height="16"
        rx="8"
        fill={stroke}
        fillOpacity="0.06"
        stroke={stroke}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      <text
        x="115"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.4"
        fontSize="8"
        fontFamily="monospace"
      >
        landscape
      </text>{" "}
      <rect
        x="158"
        y="150"
        width="55"
        height="16"
        rx="8"
        fill={stroke}
        fillOpacity="0.06"
        stroke={stroke}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      <text
        x="185"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.4"
        fontSize="8"
        fontFamily="monospace"
      >
        outdoor
      </text>{" "}
      <rect
        x="220"
        y="150"
        width="40"
        height="16"
        rx="8"
        fill={ORANGE}
        fillOpacity="0.15"
        stroke={ORANGE}
        strokeOpacity="0.35"
        strokeWidth="1"
      />{" "}
      <text
        x="240"
        y="162"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="8"
        fontWeight="600"
        fontFamily="monospace"
      >
        PRO
      </text>{" "}
    </BaseSVG>
  );
}
export function IllustrationSections({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      <rect
        x="30"
        y="25"
        width="70"
        height="155"
        rx="10"
        fill={stroke}
        fillOpacity="0.04"
        stroke={stroke}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          {" "}
          <rect
            x="40"
            y={42 + i * 30}
            width="50"
            height="18"
            rx="5"
            fill={ORANGE}
            fillOpacity="0.10"
          />{" "}
          <rect
            x="44"
            y={48 + i * 30}
            width="6"
            height="6"
            rx="2"
            fill={ORANGE}
            fillOpacity="0.6"
          />{" "}
          <rect
            x="54"
            y={49 + i * 30}
            width="28"
            height="4"
            rx="2"
            fill={stroke}
            fillOpacity="0.25"
          />{" "}
        </g>
      ))}{" "}
      {[3, 4].map((i) => (
        <g key={i}>
          {" "}
          <rect
            x="40"
            y={42 + i * 30}
            width="50"
            height="18"
            rx="5"
            fill={stroke}
            fillOpacity="0.03"
            stroke={stroke}
            strokeOpacity="0.06"
            strokeWidth="1"
            strokeDasharray="3 2"
          />{" "}
          <rect
            x="44"
            y={48 + i * 30}
            width="6"
            height="6"
            rx="2"
            fill={stroke}
            fillOpacity="0.08"
          />{" "}
          <rect
            x="54"
            y={49 + i * 30}
            width="28"
            height="4"
            rx="2"
            fill={stroke}
            fillOpacity="0.06"
          />{" "}
          <circle
            cx="82"
            cy={51 + i * 30}
            r="4"
            fill={stroke}
            fillOpacity="0.08"
          />{" "}
        </g>
      ))}{" "}
      <rect
        x="115"
        y="25"
        width="175"
        height="155"
        rx="10"
        fill={stroke}
        fillOpacity="0.02"
        stroke={stroke}
        strokeOpacity="0.08"
        strokeWidth="1"
      />{" "}
      <rect
        x="115"
        y="108"
        width="175"
        height="72"
        rx="0"
        fill={stroke}
        fillOpacity="0.04"
      />{" "}
      <rect
        x="115"
        y="107"
        width="175"
        height="1"
        fill={stroke}
        fillOpacity="0.08"
      />{" "}
      <rect
        x="125"
        y="35"
        width="155"
        height="10"
        rx="3"
        fill={ORANGE}
        fillOpacity="0.25"
      />{" "}
      <rect
        x="125"
        y="52"
        width="115"
        height="8"
        rx="3"
        fill={stroke}
        fillOpacity="0.07"
      />{" "}
      <rect
        x="125"
        y="67"
        width="130"
        height="8"
        rx="3"
        fill={stroke}
        fillOpacity="0.07"
      />{" "}
      <rect
        x="125"
        y="82"
        width="100"
        height="8"
        rx="3"
        fill={stroke}
        fillOpacity="0.07"
      />{" "}
      <rect
        x="165"
        y="122"
        width="90"
        height="28"
        rx="14"
        fill={ORANGE}
        fillOpacity="0.12"
        stroke={ORANGE}
        strokeOpacity="0.35"
        strokeWidth="1"
      />{" "}
      <text
        x="210"
        y="140"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="11"
        fontWeight="700"
        fontFamily="monospace"
      >
        UNLOCK PRO
      </text>{" "}
      <path
        d="M195 105 L210 113"
        stroke={ORANGE}
        strokeOpacity="0.3"
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />{" "}
    </BaseSVG>
  );
}
export function IllustrationLimits({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      <circle
        cx="95"
        cy="100"
        r="52"
        stroke={stroke}
        strokeOpacity="0.07"
        strokeWidth="8"
      />{" "}
      <circle
        cx="95"
        cy="100"
        r="52"
        stroke={stroke}
        strokeOpacity="0.2"
        strokeWidth="8"
        strokeDasharray={`${2 * Math.PI * 52 * 0.35} ${2 * Math.PI * 52 * 0.65}`}
        strokeLinecap="round"
        transform="rotate(-90 95 100)"
      />{" "}
      <text
        x="95"
        y="95"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.4"
        fontSize="18"
        fontWeight="700"
        fontFamily="monospace"
      >
        35%
      </text>{" "}
      <text
        x="95"
        y="112"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.2"
        fontSize="9"
        fontFamily="monospace"
      >
        DAILY CAP
      </text>{" "}
      <text
        x="95"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.2"
        fontSize="9"
        fontFamily="monospace"
      >
        FREE
      </text>{" "}
      <line
        x1="168"
        y1="40"
        x2="168"
        y2="165"
        stroke={stroke}
        strokeOpacity="0.06"
        strokeWidth="1"
      />{" "}
      <path
        d="M195 100 C195 85 208 78 218 85 C228 92 228 108 218 115 C208 122 195 115 195 100 C195 85 208 78 218 85"
        stroke={ORANGE}
        strokeOpacity="0.6"
        strokeWidth="3"
        fill="none"
      />{" "}
      <path
        d="M195 100 C195 115 208 122 218 115 C228 108 228 92 218 85 C208 78 195 85 195 100"
        stroke={ORANGE}
        strokeOpacity="0.6"
        strokeWidth="3"
        fill="none"
      />{" "}
      <path
        d="M218 100 C218 85 231 78 241 85 C251 92 251 108 241 115 C231 122 218 115 218 100 C218 85 231 78 241 85"
        stroke={ORANGE}
        strokeOpacity="0.95"
        strokeWidth="3"
        fill="none"
      />{" "}
      <path
        d="M218 100 C218 115 231 122 241 115 C251 108 251 92 241 85 C231 78 218 85 218 100"
        stroke={ORANGE}
        strokeOpacity="0.95"
        strokeWidth="3"
        fill="none"
      />{" "}
      <circle cx="195" cy="100" r="4" fill={ORANGE} fillOpacity="0.7" />{" "}
      <circle cx="265" cy="100" r="4" fill={ORANGE} fillOpacity="0.7" />{" "}
      <text
        x="228"
        y="145"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="10"
        fontWeight="600"
        fontFamily="monospace"
      >
        UNLIMITED
      </text>{" "}
      <text
        x="228"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.3"
        fontSize="9"
        fontFamily="monospace"
      >
        PRO
      </text>{" "}
      <path
        d="M152 100 L175 100"
        stroke={stroke}
        strokeOpacity="0.15"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />{" "}
      <polygon
        points="175,96 183,100 175,104"
        fill={stroke}
        fillOpacity="0.15"
      />{" "}
    </BaseSVG>
  );
}
export function IllustrationV4({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  const nodes = [
    { cx: 160, cy: 55, r: 10 },
    { cx: 80, cy: 95, r: 7 },
    { cx: 240, cy: 95, r: 7 },
    { cx: 55, cy: 148, r: 5 },
    { cx: 118, cy: 148, r: 5 },
    { cx: 200, cy: 148, r: 5 },
    { cx: 268, cy: 148, r: 5 },
  ];
  const edges = [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [2, 6],
  ];
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      <rect
        x="254"
        y="14"
        width="44"
        height="20"
        rx="10"
        fill={ORANGE}
        fillOpacity="0.15"
        stroke={ORANGE}
        strokeOpacity="0.4"
        strokeWidth="1"
      />{" "}
      <text
        x="276"
        y="28"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.95"
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        v4
      </text>{" "}
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={nodes[a].cx}
          y1={nodes[a].cy}
          x2={nodes[b].cx}
          y2={nodes[b].cy}
          stroke={ORANGE}
          strokeOpacity="0.18"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      ))}{" "}
      <circle
        cx="160"
        cy="55"
        r="22"
        stroke={ORANGE}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      <circle
        cx="160"
        cy="55"
        r="34"
        stroke={ORANGE}
        strokeOpacity="0.05"
        strokeWidth="1"
      />{" "}
      {nodes.map((n, i) => (
        <g key={i}>
          {" "}
          <circle
            cx={n.cx}
            cy={n.cy}
            r={n.r + 4}
            fill={ORANGE}
            fillOpacity="0.04"
          />{" "}
          <circle
            cx={n.cx}
            cy={n.cy}
            r={n.r}
            fill={i === 0 ? ORANGE : stroke}
            fillOpacity={i === 0 ? 0.25 : 0.07}
            stroke={i === 0 ? ORANGE : stroke}
            strokeOpacity={i === 0 ? 0.7 : 0.15}
            strokeWidth="1"
          />{" "}
        </g>
      ))}{" "}
      <rect
        x="88"
        y="168"
        width="144"
        height="26"
        rx="13"
        fill={ORANGE}
        fillOpacity="0.08"
        stroke={ORANGE}
        strokeOpacity="0.2"
        strokeWidth="1"
      />{" "}
      <text
        x="160"
        y="185"
        textAnchor="middle"
        fill={ORANGE}
        fillOpacity="0.9"
        fontSize="13"
        fontWeight="700"
        fontFamily="monospace"
      >
        300+ إجراء
      </text>{" "}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          {" "}
          <rect
            x="272"
            y={60 + i * 22}
            width="34"
            height="14"
            rx="7"
            fill={stroke}
            fillOpacity={0.03 + i * 0.01}
            stroke={stroke}
            strokeOpacity="0.06"
            strokeWidth="1"
          />{" "}
          <path
            d={`M${278} ${67 + i * 22} L${281} ${70 + i * 22} L${286} ${64 + i * 22}`}
            stroke={ORANGE}
            strokeOpacity={0.25 + i * 0.2}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />{" "}
        </g>
      ))}{" "}
      <text
        x="160"
        y="58"
        textAnchor="middle"
        fill={isDark ? "white" : "#1A1A1A"}
        fillOpacity="0.7"
        fontSize="8"
        fontWeight="700"
        fontFamily="monospace"
      >
        AI
      </text>{" "}
      <text
        x="55"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.18"
        fontSize="7"
        fontFamily="monospace"
      >
        kick
      </text>{" "}
      <text
        x="118"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.18"
        fontSize="7"
        fontFamily="monospace"
      >
        role
      </text>{" "}
      <text
        x="200"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.18"
        fontSize="7"
        fontFamily="monospace"
      >
        msg
      </text>{" "}
      <text
        x="268"
        y="162"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.18"
        fontSize="7"
        fontFamily="monospace"
      >
        ban
      </text>{" "}
    </BaseSVG>
  );
}
export function IllustrationMaxUnlimited({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      <circle cx="160" cy="100" r="70" fill={ORANGE} fillOpacity="0.07" />{" "}
      <circle
        cx="160"
        cy="100"
        r="68"
        stroke={ORANGE}
        strokeOpacity="0.18"
        strokeWidth="1"
        strokeDasharray="4 4"
      />{" "}
      <circle
        cx="160"
        cy="100"
        r="50"
        stroke={ORANGE}
        strokeOpacity="0.10"
        strokeWidth="1"
      />{" "}
      <path
        d="M105 100 C105 78 124 65 140 75 C156 85 160 100 160 100 C160 100 164 115 180 125 C196 135 215 122 215 100 C215 78 196 65 180 75 C164 85 160 100 160 100 C160 100 156 115 140 125 C124 135 105 122 105 100 Z"
        stroke={ORANGE}
        strokeWidth="3.5"
        strokeOpacity="0.9"
        fill="none"
        strokeLinecap="round"
      />{" "}
      <circle cx="160" cy="100" r="5" fill={ORANGE} fillOpacity="0.9" />{" "}
      <circle cx="105" cy="100" r="4" fill={ORANGE} fillOpacity="0.6" />{" "}
      <circle cx="215" cy="100" r="4" fill={ORANGE} fillOpacity="0.6" />{" "}
      <rect
        x="120"
        y="155"
        width="80"
        height="26"
        rx="13"
        fill={ORANGE}
        fillOpacity="0.12"
        stroke={ORANGE}
        strokeOpacity="0.35"
        strokeWidth="1"
      />{" "}
      <text
        x="160"
        y="172"
        textAnchor="middle"
        fill={ORANGE}
        fontSize="12"
        fontWeight="700"
        fontFamily="monospace"
      >
        MAX ∞
      </text>{" "}
      {[
        { x: 42, y: 55, label: "إجراءات" },
        { x: 275, y: 55, label: "سرعة" },
        { x: 42, y: 148, label: "ذاكرة" },
        { x: 275, y: 148, label: "AI" },
      ].map((item, i) => (
        <g key={i}>
          {" "}
          <circle
            cx={item.x}
            cy={item.y}
            r="18"
            fill={stroke}
            fillOpacity="0.03"
            stroke={ORANGE}
            strokeOpacity="0.18"
            strokeWidth="1"
          />{" "}
          <text
            x={item.x}
            y={item.y + 4}
            textAnchor="middle"
            fill={stroke}
            fillOpacity="0.45"
            fontSize="8"
            fontFamily="monospace"
          >
            {item.label}
          </text>{" "}
        </g>
      ))}{" "}
      {[
        [42, 55],
        [275, 55],
        [42, 148],
        [275, 148],
      ].map(([x, y], i) => (
        <line
          key={i}
          x1={x}
          y1={y}
          x2="160"
          y2="100"
          stroke={ORANGE}
          strokeOpacity="0.08"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      ))}{" "}
      <text
        x="160"
        y="30"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.2"
        fontSize="9"
        fontFamily="monospace"
        letterSpacing="3"
      >
        UNLIMITED
      </text>{" "}
    </BaseSVG>
  );
}
export function IllustrationMaxPriority({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "white" : "#1A1A1A";
  return (
    <BaseSVG isDark={isDark}>
      {" "}
      {[3, 2, 1, 0].map((i) => (
        <rect
          key={i}
          x={55 + i * 8}
          y={45 + i * 8}
          width="200"
          height="110"
          rx="12"
          fill={stroke}
          fillOpacity={0.01 + i * 0.015}
          stroke={stroke}
          strokeOpacity={0.03 + i * 0.03}
          strokeWidth="1"
        />
      ))}{" "}
      <rect
        x="55"
        y="45"
        width="200"
        height="110"
        rx="12"
        fill={isDark ? "#0d0d14" : "#FAFAFA"}
        stroke={ORANGE}
        strokeOpacity="0.4"
        strokeWidth="1.5"
      />{" "}
      <rect
        x="70"
        y="60"
        width="70"
        height="8"
        rx="4"
        fill={ORANGE}
        fillOpacity="0.55"
      />{" "}
      <rect
        x="70"
        y="75"
        width="50"
        height="6"
        rx="3"
        fill={stroke}
        fillOpacity="0.12"
      />{" "}
      <rect
        x="185"
        y="58"
        width="55"
        height="20"
        rx="10"
        fill={ORANGE}
        fillOpacity="0.15"
        stroke={ORANGE}
        strokeOpacity="0.4"
        strokeWidth="1"
      />{" "}
      <text
        x="212"
        y="72"
        textAnchor="middle"
        fill={ORANGE}
        fontSize="9"
        fontWeight="700"
        fontFamily="monospace"
      >
        PRIORITY
      </text>{" "}
      <path
        d="M70 100 L170 100"
        stroke={ORANGE}
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
      />{" "}
      <path
        d="M70 112 L150 112"
        stroke={stroke}
        strokeOpacity="0.10"
        strokeWidth="1.5"
        strokeLinecap="round"
      />{" "}
      <path
        d="M70 122 L130 122"
        stroke={stroke}
        strokeOpacity="0.07"
        strokeWidth="1.5"
        strokeLinecap="round"
      />{" "}
      <path
        d="M200 95 L230 100 L200 105 L205 100 Z"
        fill={ORANGE}
        fillOpacity="0.8"
      />{" "}
      <circle cx="230" cy="100" r="3" fill={ORANGE} fillOpacity="0.5" />{" "}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          {" "}
          <circle
            cx="245"
            cy={60 + i * 22}
            r="8"
            fill={ORANGE}
            fillOpacity={0.1 + i * 0.08}
            stroke={ORANGE}
            strokeOpacity={0.25 + i * 0.1}
            strokeWidth="1"
          />{" "}
          <path
            d={`M${241} ${60 + i * 22} L${244} ${63 + i * 22} L${249} ${57 + i * 22}`}
            stroke={ORANGE}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />{" "}
        </g>
      ))}{" "}
      <text
        x="160"
        y="178"
        textAnchor="middle"
        fill={stroke}
        fillOpacity="0.2"
        fontSize="9"
        fontFamily="monospace"
      >
        أولوية قصوى + معالجة فورية
      </text>{" "}
    </BaseSVG>
  );
}
