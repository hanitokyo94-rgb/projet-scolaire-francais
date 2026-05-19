import { ORANGE, DARK_CARD, PEACH, DARK, GRAY_CARD } from "../constants";

export function AgentChatSVG() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <rect x="16" y="12" width="288" height="176" rx="16" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="1"/>
      <rect x="16" y="12" width="288" height="32" rx="16" fill="rgba(255,255,255,0.05)"/>
      <rect x="16" y="32" width="288" height="12" fill="rgba(255,255,255,0.05)"/>
      <circle cx="32" cy="28" r="5" fill="rgba(255,255,255,0.15)"/>
      <rect x="100" y="20" width="120" height="16" rx="8" fill="rgba(255,255,255,0.07)"/>
      <text x="160" y="32" fill="rgba(255,255,255,0.3)" fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="600">Drox Agent</text>
      <rect x="120" y="56" width="170" height="26" rx="13" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <text x="136" y="73" fill="rgba(255,255,255,0.65)" fontSize="9" fontFamily="system-ui">أضف رول Moderator لـ Ahmed</text>
      <circle cx="32" cy="108" r="10" fill={ORANGE} fillOpacity="0.2" stroke={ORANGE} strokeWidth="1"/>
      <text x="32" y="112" fill={ORANGE} fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="700">D</text>
      <rect x="48" y="94" width="180" height="42" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <rect x="58" y="102" width="100" height="6" rx="3" fill="rgba(255,255,255,0.2)"/>
      <rect x="58" y="114" width="140" height="5" rx="2.5" fill="rgba(255,255,255,0.1)"/>
      <rect x="58" y="124" width="80" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      <rect x="48" y="146" width="110" height="22" rx="11" fill={ORANGE} fillOpacity="0.15" stroke={ORANGE} strokeWidth="1"/>
      <circle cx="66" cy="157" r="4" fill={ORANGE} fillOpacity="0.6"/>
      <text x="76" y="161" fill={ORANGE} fontSize="8" fontFamily="system-ui" fontWeight="600">تم إضافة الرول ✓</text>
    </svg>
  );
}

export function DiscordBotSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <rect x="12" y="12" width="52" height="176" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      {[0,1,2,3].map(i => (
        <circle key={i} cx="38" cy={32 + i * 36} r="14" fill={i === 0 ? "#5865F2" : "rgba(255,255,255,0.06)"} stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      ))}
      <rect x="72" y="12" width="216" height="176" rx="12" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      <rect x="84" y="22" width="80" height="10" rx="5" fill="rgba(255,255,255,0.15)"/>
      <rect x="84" y="38" width="120" height="6" rx="3" fill="rgba(255,255,255,0.06)"/>
      <circle cx="90" cy="72" r="8" fill="rgba(255,255,255,0.1)"/>
      <rect x="104" y="65" width="90" height="6" rx="3" fill="rgba(255,255,255,0.2)"/>
      <rect x="104" y="76" width="140" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      <circle cx="90" cy="106" r="8" fill={ORANGE} fillOpacity="0.3"/>
      <text x="90" y="110" fill={ORANGE} fontSize="7" textAnchor="middle" fontWeight="700">D</text>
      <rect x="104" y="98" width="60" height="6" rx="3" fill={ORANGE} fillOpacity="0.5"/>
      <rect x="104" y="109" width="150" height="5" rx="2.5" fill="rgba(255,255,255,0.12)"/>
      <rect x="104" y="119" width="110" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      <rect x="84" y="156" width="192" height="22" rx="11" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <text x="96" y="171" fill="rgba(255,255,255,0.2)" fontSize="9" fontFamily="system-ui">/أضف-رول @user Moderator</text>
      <circle cx="268" cy="167" r="8" fill={ORANGE}/>
      <path d="M264 167 l5-3 0 6z" fill="white"/>
    </svg>
  );
}

export function CodexSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <rect x="10" y="10" width="130" height="180" rx="14" fill="rgba(0,0,0,0.06)" stroke="rgba(0,0,0,0.1)" strokeWidth="1"/>
      <rect x="10" y="10" width="130" height="26" rx="14" fill="rgba(0,0,0,0.05)"/>
      <rect x="10" y="28" width="130" height="8" fill="rgba(0,0,0,0.05)"/>
      <text x="75" y="28" fill="rgba(0,0,0,0.3)" fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="600">Drox Codex</text>
      <rect x="18" y="48" width="114" height="20" rx="10" fill="rgba(0,0,0,0.07)"/>
      <text x="26" y="62" fill="rgba(0,0,0,0.45)" fontSize="8" fontFamily="system-ui">ابنِ موقع portfolio</text>
      <rect x="18" y="75" width="114" height="44" rx="10" fill={ORANGE} fillOpacity="0.12" stroke={ORANGE} strokeWidth="0.8" strokeOpacity="0.3"/>
      <rect x="26" y="83" width="70" height="5" rx="2.5" fill={ORANGE} fillOpacity="0.5"/>
      <rect x="26" y="93" width="95" height="4" rx="2" fill="rgba(0,0,0,0.1)"/>
      <rect x="26" y="102" width="80" height="4" rx="2" fill="rgba(0,0,0,0.08)"/>
      {["index.html","style.css","app.js"].map((f,i) => (
        <g key={f}>
          <circle cx="22" cy={132 + i * 16} r="4" fill={i === 0 ? "#22c55e" : i === 1 ? ORANGE : "rgba(0,0,0,0.1)"}/>
          <text x="30" y={136 + i * 16} fill="rgba(0,0,0,0.4)" fontSize="7" fontFamily="monospace">{f}</text>
        </g>
      ))}
      <rect x="148" y="10" width="142" height="180" rx="14" fill={DARK_CARD}/>
      <rect x="148" y="10" width="142" height="22" rx="14" fill="#2A2A2A"/>
      <rect x="148" y="24" width="142" height="8" fill="#2A2A2A"/>
      <rect x="156" y="42" width="70" height="5" rx="2.5" fill="rgba(255,255,255,0.15)"/>
      <rect x="156" y="53" width="110" height="4" rx="2" fill="rgba(255,255,255,0.06)"/>
      <rect x="156" y="63" width="90" height="4" rx="2" fill="rgba(255,255,255,0.06)"/>
      <rect x="156" y="80" width="120" height="60" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      <text x="170" y="100" fill="rgba(255,255,255,0.5)" fontSize="7" fontFamily="monospace">{'const App = () => ('}</text>
      <text x="170" y="114" fill="rgba(255,255,255,0.3)" fontSize="7" fontFamily="monospace">&lt;h1&gt;Hello World&lt;/h1&gt;</text>
      <text x="170" y="128" fill="rgba(255,255,255,0.5)" fontSize="7" fontFamily="monospace">);</text>
      <rect x="156" y="151" width="124" height="20" rx="10" fill="#22c55e" fillOpacity="0.15"/>
      <text x="170" y="165" fill="#22c55e" fontSize="7" fontFamily="system-ui" fontWeight="600">Live preview ↗</text>
      <rect x="148" y="172" width="142" height="18" rx="0" fill="rgba(255,255,255,0.03)"/>
    </svg>
  );
}

export function WebsiteSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <rect x="10" y="10" width="280" height="180" rx="14" fill="rgba(0,0,0,0.05)" stroke="rgba(0,0,0,0.08)" strokeWidth="1"/>
      <rect x="10" y="10" width="280" height="24" rx="14" fill="rgba(0,0,0,0.03)"/>
      <rect x="10" y="24" width="280" height="10" fill="rgba(0,0,0,0.03)"/>
      <circle cx="36" cy="22" r="5" fill="rgba(0,0,0,0.04)" stroke="rgba(0,0,0,0.06)" strokeWidth="1"/>
      <rect x="48" y="16" width="120" height="12" rx="6" fill="rgba(0,0,0,0.04)"/>
      <rect x="48" y="18" width="40" height="3" rx="1.5" fill="rgba(0,0,0,0.2)"/>
      <rect x="48" y="24" width="80" height="2" rx="1" fill="rgba(0,0,0,0.06)"/>
      <rect x="60" y="48" width="180" height="12" rx="6" fill="rgba(0,0,0,0.06)"/>
      <rect x="60" y="48" width="100" height="3" rx="1.5" fill="rgba(0,0,0,0.2)"/>
      <rect x="60" y="54" width="140" height="3" rx="1.5" fill="rgba(0,0,0,0.08)"/>
      <rect x="60" y="72" width="180" height="24" rx="8" fill={ORANGE} fillOpacity="0.08" stroke={ORANGE} strokeWidth="0.8" strokeOpacity="0.2"/>
      <text x="80" y="88" fill={ORANGE} fontSize="9" fontFamily="system-ui" fontWeight="600">Your portfolio is ready!</text>
      <rect x="60" y="108" width="180" height="5" rx="2.5" fill="rgba(0,0,0,0.08)"/>
      <rect x="60" y="120" width="160" height="5" rx="2.5" fill="rgba(0,0,0,0.06)"/>
      <rect x="60" y="132" width="170" height="5" rx="2.5" fill="rgba(0,0,0,0.05)"/>
      <rect x="60" y="144" width="120" height="5" rx="2.5" fill={ORANGE} fillOpacity="0.3"/>
      <rect x="60" y="156" width="60" height="5" rx="2.5" fill="rgba(0,0,0,0.1)"/>
    </svg>
  );
}

export function InfraSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <rect x="12" y="12" width="276" height="176" rx="16" fill="rgba(0,0,0,0.05)" stroke="rgba(0,0,0,0.08)" strokeWidth="1"/>
      <rect x="12" y="12" width="276" height="28" rx="16" fill="rgba(0,0,0,0.04)"/>
      <rect x="12" y="28" width="276" height="12" fill="rgba(0,0,0,0.04)"/>
      <circle cx="30" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      <circle cx="44" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      <circle cx="58" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      <rect x="72" y="18" width="60" height="16" rx="8" fill={ORANGE} fillOpacity="0.15"/>
      <text x="102" y="30" fill={ORANGE} fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="600">bot.js</text>
      <rect x="136" y="18" width="60" height="16" rx="8" fill="rgba(0,0,0,0.05)"/>
      <text x="166" y="30" fill="rgba(0,0,0,0.3)" fontSize="8" textAnchor="middle" fontFamily="monospace">index.js</text>
      {[
        { indent: 0, w: 80, c: "#5865F2", o: 0.7 },
        { indent: 16, w: 100, c: "rgba(0,0,0,0.15)", o: 1 },
        { indent: 16, w: 130, c: ORANGE, o: 0.6 },
        { indent: 16, w: 90, c: "rgba(0,0,0,0.15)", o: 1 },
        { indent: 16, w: 110, c: "#22c55e", o: 0.6 },
        { indent: 16, w: 80, c: "rgba(0,0,0,0.1)", o: 1 },
        { indent: 0, w: 60, c: "rgba(0,0,0,0.2)", o: 1 },
        { indent: 16, w: 120, c: ORANGE, o: 0.5 },
        { indent: 16, w: 90, c: "rgba(0,0,0,0.12)", o: 1 },
      ].map((l, i) => (
        <rect key={i} x={20 + l.indent} y={50 + i * 13} width={l.w} height="5" rx="2.5" fill={l.c} fillOpacity={l.o}/>
      ))}
      <rect x="12" y="164" width="276" height="24" rx="0" fill="rgba(0,0,0,0.04)"/>
      <rect x="12" y="164" width="276" height="3" fill="rgba(0,0,0,0.05)"/>
      <circle cx="28" cy="176" r="4" fill="#22c55e" fillOpacity="0.8"/>
      <text x="38" y="180" fill="rgba(0,0,0,0.3)" fontSize="7.5" fontFamily="system-ui">Bot Online · 42ms</text>
      <rect x="220" y="169" width="56" height="14" rx="7" fill={ORANGE} fillOpacity="0.15"/>
      <text x="248" y="180" fill={ORANGE} fontSize="7.5" textAnchor="middle" fontFamily="system-ui" fontWeight="600">نشر ✓</text>
    </svg>
  );
}
