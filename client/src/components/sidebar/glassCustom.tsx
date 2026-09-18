// glassCustom.tsx — hand-designed frosted-glass glyphs that complete the Nucleo
// set (nucleoapp.com/svg-glass-icons) for concepts the pack doesn't ship:
// logout (door + exit arrow), trash, ticket, shield, crown, mic, globe.
//
// Built with the exact Nucleo glass recipe so they blend in seamlessly:
//   - "origin" body filled with the translucent glass gradient (#E3E3E5/.6 → #BBBBC0/.6)
//   - a blurred "clone" of the body clipped to itself (the frosted inner glow)
//   - crisp rim highlight (white → transparent) drawn as a .75 stroke
//   - dark anchor parts (#575757 → #151515) for solid machine-cut details
// All ids are prefixed per glyph (ncg-<name>-*) so they never collide with the
// generated set. 24×24 grid, renders at 18px in the sidebar — keep shapes chunky.
import React from "react";

const GLASS_BODY_0 = (id: string, y1: number, y2: number) => (
  <linearGradient id={id} x1="12" y1={y1} x2="12" y2={y2} gradientUnits="userSpaceOnUse">
    <stop style={{"stopColor":"var(--ncg-c)"}} stopOpacity=".6" />
    <stop offset="1" style={{"stopColor":"var(--ncg-d)"}} stopOpacity=".6" />
  </linearGradient>
);

const DARK_ANCHOR = (id: string, y1: number, y2: number) => (
  <linearGradient id={id} x1="12" y1={y1} x2="12" y2={y2} gradientUnits="userSpaceOnUse">
    <stop style={{"stopColor":"var(--ncg-a)"}} />
    <stop offset="1" style={{"stopColor":"var(--ncg-b)"}} />
  </linearGradient>
);

const RIM = (id: string, y1: number, y2: number) => (
  <linearGradient id={id} x1="12" y1={y1} x2="12" y2={y2} gradientUnits="userSpaceOnUse">
    <stop stopColor="#fff" />
    <stop offset="1" stopColor="#fff" stopOpacity="0" />
  </linearGradient>
);

const BLUR_FILTER = (id: string) => (
  <filter
    id={id}
    x="-100%"
    y="-100%"
    width="400%"
    height="400%"
    filterUnits="objectBoundingBox"
    primitiveUnits="userSpaceOnUse"
  >
    <feGaussianBlur stdDeviation="2" x="0%" y="0%" width="100%" height="100%" in="SourceGraphic" edgeMode="none" />
  </filter>
);

export const CUSTOM_GLASS_ICONS: Record<string, React.ReactNode> = {
  /* ── logout ─ door panel + chunky exit arrow ─────────────────────────── */
  logout: (
    <>
      <g fill="none">
        {/* door frame (thick bracket, opening to the right) — glass body */}
        <path
          d="M11 21H6.5A3.5 3.5 0 0 1 3 17.5v-11A3.5 3.5 0 0 1 6.5 3H11a1.1 1.1 0 0 1 0 2.2H6.5A1.3 1.3 0 0 0 5.2 6.5v11a1.3 1.3 0 0 0 1.3 1.3H11A1.1 1.1 0 0 1 11 21Z"
          fill="url(#ncg-logout-0)"
          data-glass="origin"
        />
        <path
          d="M11 21H6.5A3.5 3.5 0 0 1 3 17.5v-11A3.5 3.5 0 0 1 6.5 3H11a1.1 1.1 0 0 1 0 2.2H6.5A1.3 1.3 0 0 0 5.2 6.5v11a1.3 1.3 0 0 0 1.3 1.3H11A1.1 1.1 0 0 1 11 21Z"
          fill="url(#ncg-logout-0)"
          data-glass="clone"
          filter="url(#ncg-logout-f)"
          clipPath="url(#ncg-logout-c1)"
        />
        <path
          d="M11 21H6.5A3.5 3.5 0 0 1 3 17.5v-11A3.5 3.5 0 0 1 6.5 3H11a1.1 1.1 0 0 1 0 2.2H6.5A1.3 1.3 0 0 0 5.2 6.5v11a1.3 1.3 0 0 0 1.3 1.3H11A1.1 1.1 0 0 1 11 21Z"
          stroke="url(#ncg-logout-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* exit arrow — dark anchor, rounded joins */}
        <path
          d="M12.55 10.9h4.95V8.1c0-.62.73-.95 1.2-.55l4.4 3.9a.73.73 0 0 1 0 1.1l-4.4 3.9c-.47.4-1.2.07-1.2-.55v-2.8h-4.95a1.1 1.1 0 0 1 0-2.2Z"
          fill="url(#ncg-logout-1)"
          data-glass="blur"
          stroke="url(#ncg-logout-1)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <defs>
          {GLASS_BODY_0("ncg-logout-0", 3, 21)}
          {DARK_ANCHOR("ncg-logout-1", 7, 17)}
          {RIM("ncg-logout-r", 3, 12)}
          {BLUR_FILTER("ncg-logout-f")}
          <clipPath id="ncg-logout-c1">
            <path d="M11 21H6.5A3.5 3.5 0 0 1 3 17.5v-11A3.5 3.5 0 0 1 6.5 3H11a1.1 1.1 0 0 1 0 2.2H6.5A1.3 1.3 0 0 0 5.2 6.5v11a1.3 1.3 0 0 0 1.3 1.3H11A1.1 1.1 0 0 1 11 21Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── trash ─ classic can, dark lid, frosted body, inner ribs ─────────── */
  trash: (
    <>
      <g fill="none">
        {/* can body — glass */}
        <path
          d="M6.4 8.3h11.2l-.72 10.1a2.6 2.6 0 0 1-2.59 2.4H9.71a2.6 2.6 0 0 1-2.59-2.4L6.4 8.3Z"
          fill="url(#ncg-trash-0)"
          data-glass="origin"
        />
        <path
          d="M6.4 8.3h11.2l-.72 10.1a2.6 2.6 0 0 1-2.59 2.4H9.71a2.6 2.6 0 0 1-2.59-2.4L6.4 8.3Z"
          fill="url(#ncg-trash-0)"
          data-glass="clone"
          filter="url(#ncg-trash-f)"
          clipPath="url(#ncg-trash-c1)"
        />
        <path
          d="M6.4 8.3h11.2l-.72 10.1a2.6 2.6 0 0 1-2.59 2.4H9.71a2.6 2.6 0 0 1-2.59-2.4L6.4 8.3Z"
          stroke="url(#ncg-trash-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* inner ribs — dark translucent */}
        <path
          d="M10.15 11v6.6M13.85 11v6.6"
          stroke="url(#ncg-trash-1)"
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity=".55"
        />
        {/* lid — dark anchor */}
        <path
          d="M4.7 5.1h14.6a.95.95 0 0 1 0 1.9H4.7a.95.95 0 0 1 0-1.9Z"
          fill="url(#ncg-trash-1)"
          stroke="url(#ncg-trash-r)"
          strokeWidth=".5"
        />
        {/* handle — dark anchor */}
        <path
          d="M9.9 2.6h4.2a1 1 0 0 1 1 1v.6h-6.2v-.6a1 1 0 0 1 1-1Z"
          fill="url(#ncg-trash-1)"
        />
        <defs>
          {GLASS_BODY_0("ncg-trash-0", 8, 21)}
          {DARK_ANCHOR("ncg-trash-1", 2, 8)}
          {RIM("ncg-trash-r", 5, 12)}
          {BLUR_FILTER("ncg-trash-f")}
          <clipPath id="ncg-trash-c1">
            <path d="M6.4 8.3h11.2l-.72 10.1a2.6 2.6 0 0 1-2.59 2.4H9.71a2.6 2.6 0 0 1-2.59-2.4L6.4 8.3Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── ticket ─ support ticket with side notches + perforation ─────────── */
  ticket: (
    <>
      <g fill="none">
        <path
          d="M2.9 8A2.5 2.5 0 0 1 5.4 5.5h13.2A2.5 2.5 0 0 1 21.1 8v2.1a1.9 1.9 0 0 0 0 3.8V16a2.5 2.5 0 0 1-2.5 2.5H5.4A2.5 2.5 0 0 1 2.9 16v-2.1a1.9 1.9 0 0 0 0-3.8V8Z"
          fill="url(#ncg-ticket-0)"
          data-glass="origin"
        />
        <path
          d="M2.9 8A2.5 2.5 0 0 1 5.4 5.5h13.2A2.5 2.5 0 0 1 21.1 8v2.1a1.9 1.9 0 0 0 0 3.8V16a2.5 2.5 0 0 1-2.5 2.5H5.4A2.5 2.5 0 0 1 2.9 16v-2.1a1.9 1.9 0 0 0 0-3.8V8Z"
          fill="url(#ncg-ticket-0)"
          data-glass="clone"
          filter="url(#ncg-ticket-f)"
          clipPath="url(#ncg-ticket-c1)"
        />
        <path
          d="M2.9 8A2.5 2.5 0 0 1 5.4 5.5h13.2A2.5 2.5 0 0 1 21.1 8v2.1a1.9 1.9 0 0 0 0 3.8V16a2.5 2.5 0 0 1-2.5 2.5H5.4A2.5 2.5 0 0 1 2.9 16v-2.1a1.9 1.9 0 0 0 0-3.8V8Z"
          stroke="url(#ncg-ticket-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* perforation — dark dashed */}
        <path
          d="M15.6 7.4v9.2"
          stroke="url(#ncg-ticket-1)"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeDasharray="1.7 1.9"
          opacity=".7"
        />
        <defs>
          {GLASS_BODY_0("ncg-ticket-0", 5.5, 18.5)}
          {DARK_ANCHOR("ncg-ticket-1", 7, 17)}
          {RIM("ncg-ticket-r", 5.5, 12)}
          {BLUR_FILTER("ncg-ticket-f")}
          <clipPath id="ncg-ticket-c1">
            <path d="M2.9 8A2.5 2.5 0 0 1 5.4 5.5h13.2A2.5 2.5 0 0 1 21.1 8v2.1a1.9 1.9 0 0 0 0 3.8V16a2.5 2.5 0 0 1-2.5 2.5H5.4A2.5 2.5 0 0 1 2.9 16v-2.1a1.9 1.9 0 0 0 0-3.8V8Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── shield ─ protection, frosted body + bright rim ──────────────────── */
  shield: (
    <>
      <g fill="none">
        <path
          d="M20 12.5c0 4.9-3.44 7.4-7.56 8.85a1.3 1.3 0 0 1-.88 0C7.44 19.9 4 17.4 4 12.5V6.3a1.3 1.3 0 0 1 1.3-1.3c2 0 4.42-1.24 6.13-2.72a.9.9 0 0 1 1.14 0C14.28 3.76 16.7 5 18.7 5A1.3 1.3 0 0 1 20 6.3v6.2Z"
          fill="url(#ncg-shield-0)"
          data-glass="origin"
        />
        <path
          d="M20 12.5c0 4.9-3.44 7.4-7.56 8.85a1.3 1.3 0 0 1-.88 0C7.44 19.9 4 17.4 4 12.5V6.3a1.3 1.3 0 0 1 1.3-1.3c2 0 4.42-1.24 6.13-2.72a.9.9 0 0 1 1.14 0C14.28 3.76 16.7 5 18.7 5A1.3 1.3 0 0 1 20 6.3v6.2Z"
          fill="url(#ncg-shield-0)"
          data-glass="clone"
          filter="url(#ncg-shield-f)"
          clipPath="url(#ncg-shield-c1)"
        />
        <path
          d="M20 12.5c0 4.9-3.44 7.4-7.56 8.85a1.3 1.3 0 0 1-.88 0C7.44 19.9 4 17.4 4 12.5V6.3a1.3 1.3 0 0 1 1.3-1.3c2 0 4.42-1.24 6.13-2.72a.9.9 0 0 1 1.14 0C14.28 3.76 16.7 5 18.7 5A1.3 1.3 0 0 1 20 6.3v6.2Z"
          stroke="url(#ncg-shield-r)"
          strokeWidth=".8"
          data-glass="edge"
        />
        {/* inner sheen */}
        <path d="M7.1 7.4c1.6-.24 3.2-.86 4.4-1.66" stroke="url(#ncg-shield-r)" strokeWidth="1" strokeLinecap="round" opacity=".8" />
        <defs>
          {GLASS_BODY_0("ncg-shield-0", 2.2, 21.6)}
          {RIM("ncg-shield-r", 2.2, 14)}
          {BLUR_FILTER("ncg-shield-f")}
          <clipPath id="ncg-shield-c1">
            <path d="M20 12.5c0 4.9-3.44 7.4-7.56 8.85a1.3 1.3 0 0 1-.88 0C7.44 19.9 4 17.4 4 12.5V6.3a1.3 1.3 0 0 1 1.3-1.3c2 0 4.42-1.24 6.13-2.72a.9.9 0 0 1 1.14 0C14.28 3.76 16.7 5 18.7 5A1.3 1.3 0 0 1 20 6.3v6.2Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── crown ─ premium/VIP, three peaks + dark base bar ────────────────── */
  crown: (
    <>
      <g fill="none">
        <path
          d="M3.9 15.9 2.75 9.06c-.13-.78.76-1.3 1.4-.83L8 11.2l3.28-5.86a.84.84 0 0 1 1.47 0L16 11.2l3.86-2.97c.63-.47 1.53.05 1.4.83L20.1 15.9a1.4 1.4 0 0 1-1.38 1.17H5.28A1.4 1.4 0 0 1 3.9 15.9Z"
          fill="url(#ncg-crown-0)"
          data-glass="origin"
        />
        <path
          d="M3.9 15.9 2.75 9.06c-.13-.78.76-1.3 1.4-.83L8 11.2l3.28-5.86a.84.84 0 0 1 1.47 0L16 11.2l3.86-2.97c.63-.47 1.53.05 1.4.83L20.1 15.9a1.4 1.4 0 0 1-1.38 1.17H5.28A1.4 1.4 0 0 1 3.9 15.9Z"
          fill="url(#ncg-crown-0)"
          data-glass="clone"
          filter="url(#ncg-crown-f)"
          clipPath="url(#ncg-crown-c1)"
        />
        <path
          d="M3.9 15.9 2.75 9.06c-.13-.78.76-1.3 1.4-.83L8 11.2l3.28-5.86a.84.84 0 0 1 1.47 0L16 11.2l3.86-2.97c.63-.47 1.53.05 1.4.83L20.1 15.9a1.4 1.4 0 0 1-1.38 1.17H5.28A1.4 1.4 0 0 1 3.9 15.9Z"
          stroke="url(#ncg-crown-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* base bar — dark anchor */}
        <path
          d="M5.4 18.9h13.2a.95.95 0 0 1 0 1.9H5.4a.95.95 0 0 1 0-1.9Z"
          fill="url(#ncg-crown-1)"
          stroke="url(#ncg-crown-r)"
          strokeWidth=".5"
        />
        {/* peak dots */}
        <circle cx="12" cy="3.3" r="1.05" fill="url(#ncg-crown-1)" />
        <defs>
          {GLASS_BODY_0("ncg-crown-0", 5, 17.1)}
          {DARK_ANCHOR("ncg-crown-1", 2, 21)}
          {RIM("ncg-crown-r", 5, 12)}
          {BLUR_FILTER("ncg-crown-f")}
          <clipPath id="ncg-crown-c1">
            <path d="M3.9 15.9 2.75 9.06c-.13-.78.76-1.3 1.4-.83L8 11.2l3.28-5.86a.84.84 0 0 1 1.47 0L16 11.2l3.86-2.97c.63-.47 1.53.05 1.4.83L20.1 15.9a1.4 1.4 0 0 1-1.38 1.17H5.28A1.4 1.4 0 0 1 3.9 15.9Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── mic ─ frosted capsule + dark cradle arc + stem ──────────────────── */
  mic: (
    <>
      <g fill="none">
        {/* capsule */}
        <path
          d="M9.15 5.4a2.85 2.85 0 0 1 5.7 0v5.2a2.85 2.85 0 0 1-5.7 0V5.4Z"
          fill="url(#ncg-mic-0)"
          data-glass="origin"
        />
        <path
          d="M9.15 5.4a2.85 2.85 0 0 1 5.7 0v5.2a2.85 2.85 0 0 1-5.7 0V5.4Z"
          fill="url(#ncg-mic-0)"
          data-glass="clone"
          filter="url(#ncg-mic-f)"
          clipPath="url(#ncg-mic-c1)"
        />
        <path
          d="M9.15 5.4a2.85 2.85 0 0 1 5.7 0v5.2a2.85 2.85 0 0 1-5.7 0V5.4Z"
          stroke="url(#ncg-mic-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* cradle arc + stem — dark anchor */}
        <path
          d="M5.3 10.9v.7a6.7 6.7 0 0 0 13.4 0v-.7"
          stroke="url(#ncg-mic-1)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path d="M12 18.6v2.6" stroke="url(#ncg-mic-1)" strokeWidth="1.9" strokeLinecap="round" />
        <defs>
          {GLASS_BODY_0("ncg-mic-0", 2.5, 13.5)}
          {DARK_ANCHOR("ncg-mic-1", 10, 21.2)}
          {RIM("ncg-mic-r", 2.5, 10)}
          {BLUR_FILTER("ncg-mic-f")}
          <clipPath id="ncg-mic-c1">
            <path d="M9.15 5.4a2.85 2.85 0 0 1 5.7 0v5.2a2.85 2.85 0 0 1-5.7 0V5.4Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── globe ─ website/global, frosted sphere + dark meridians ─────────── */
  globe: (
    <>
      <g fill="none">
        <circle cx="12" cy="12" r="9.1" fill="url(#ncg-globe-0)" data-glass="origin" />
        <circle cx="12" cy="12" r="9.1" fill="url(#ncg-globe-0)" data-glass="clone" filter="url(#ncg-globe-f)" />
        <circle cx="12" cy="12" r="9.1" stroke="url(#ncg-globe-r)" strokeWidth=".8" data-glass="edge" />
        {/* meridians — dark anchor */}
        <path d="M2.9 12h18.2" stroke="url(#ncg-globe-1)" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />
        <path
          d="M12 2.9c2.44 2.26 3.95 5.5 3.95 9.1s-1.5 6.84-3.95 9.1C9.55 18.84 8.05 15.6 8.05 12S9.55 5.16 12 2.9Z"
          stroke="url(#ncg-globe-1)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          opacity=".85"
        />
        <defs>
          {GLASS_BODY_0("ncg-globe-0", 2.9, 21.1)}
          {DARK_ANCHOR("ncg-globe-1", 3, 21)}
          {RIM("ncg-globe-r", 2.9, 12)}
          {BLUR_FILTER("ncg-globe-f")}
        </defs>
      </g>
    </>
  ),

  /* ── handwave ─ waving hand, the welcome gesture: frosted 4-finger palm
     + side thumb + two dark wave arcs radiating from the wrist ──────────── */
  handwave: (() => {
    const BODY =
      "M8.8 21L15.2 21A2.3 2.3 0 0 0 17.5 18.7L17.5 7.5A1.3 1.3 0 0 0 14.9 7.5L14.9 10.4A0.25 0.25 0 0 0 14.7 10.4L14.7 5.4A1.3 1.3 0 0 0 12.1 5.4L12.1 10.4A0.25 0.25 0 0 0 11.9 10.4L11.9 4.4A1.3 1.3 0 0 0 9.3 4.4L9.3 10.4A0.25 0.25 0 0 0 9.1 10.4L9.1 5.8A1.3 1.3 0 0 0 6.5 5.8L6.5 11.4C6.5 12.6 5.7 13 4.8 13A1.55 1.55 0 0 0 4.8 16.1C5.6 16.1 6.5 15.8 6.5 17L6.5 18.7A2.3 2.3 0 0 0 8.8 21Z";
    return (
      <>
        <g fill="none">
          {/* hand silhouette — glass body */}
          <path d={BODY} fill="url(#ncg-handwave-0)" data-glass="origin" />
          <path d={BODY} fill="url(#ncg-handwave-0)" data-glass="clone" filter="url(#ncg-handwave-f)" clipPath="url(#ncg-handwave-c1)" />
          <path d={BODY} stroke="url(#ncg-handwave-r)" strokeWidth=".75" data-glass="edge" />
          {/* wave motion arcs — dark anchor */}
          <path d="M2.7 16.5a6.6 6.6 0 0 0 2.2 3.2" stroke="url(#ncg-handwave-1)" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M0.9 15.1a9.6 9.6 0 0 0 3.2 4.5" stroke="url(#ncg-handwave-1)" strokeWidth="1.6" strokeLinecap="round" />
          <defs>
            {GLASS_BODY_0("ncg-handwave-0", 3.1, 21)}
            {DARK_ANCHOR("ncg-handwave-1", 14, 21)}
            {RIM("ncg-handwave-r", 3.1, 12)}
            {BLUR_FILTER("ncg-handwave-f")}
            <clipPath id="ncg-handwave-c1">
              <path d={BODY} />
            </clipPath>
          </defs>
        </g>
      </>
    );
  })(),

  /* ── mosque ─ Islamic section header (dome + crescent finial + base) ── */
  mosque: (
    <>
      <g fill="none">
        {/* dome body — glass (taller + wider than before) */}
        <path
          d="M12 1.8C7.6 4.8 5.4 8.2 5.4 11.6c0 1 .2 1.9.6 2.8h12c.4-.9.6-1.8.6-2.8 0-3.4-2.2-6.8-6.6-9.8Z"
          fill="url(#ncg-mosque-0)"
          data-glass="origin"
        />
        <path
          d="M12 1.8C7.6 4.8 5.4 8.2 5.4 11.6c0 1 .2 1.9.6 2.8h12c.4-.9.6-1.8.6-2.8 0-3.4-2.2-6.8-6.6-9.8Z"
          fill="url(#ncg-mosque-0)"
          data-glass="clone"
          filter="url(#ncg-mosque-f)"
          clipPath="url(#ncg-mosque-c1)"
        />
        <path
          d="M12 1.8C7.6 4.8 5.4 8.2 5.4 11.6c0 1 .2 1.9.6 2.8h12c.4-.9.6-1.8.6-2.8 0-3.4-2.2-6.8-6.6-9.8Z"
          stroke="url(#ncg-mosque-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* crescent finial on top — dark anchor */}
        <path
          d="M13.1 0.2a1.6 1.6 0 1 1-2 2 1.3 1.3 0 0 0 1.6-1.6 1.7 1.7 0 0 0-.4-.4Z"
          fill="url(#ncg-mosque-1)"
        />
        {/* base block — glass (wider, fills viewBox width) */}
        <rect x="3.6" y="14.2" width="16.8" height="8" rx="1.4" fill="url(#ncg-mosque-0)" data-glass="origin" />
        <rect x="3.6" y="14.2" width="16.8" height="8" rx="1.4" fill="url(#ncg-mosque-0)" data-glass="clone" filter="url(#ncg-mosque-f)" clipPath="url(#ncg-mosque-c1)" />
        <rect x="3.6" y="14.2" width="16.8" height="8" rx="1.4" stroke="url(#ncg-mosque-r)" strokeWidth=".75" data-glass="edge" />
        {/* doorway arch — dark anchor (taller) */}
        <path
          d="M9.8 22.2v-4.1a2.2 2.2 0 1 1 4.4 0v4.1Z"
          fill="url(#ncg-mosque-1)"
        />
        {/* two side windows — dark anchor */}
        <rect x="5.2" y="16.1" width="1.8" height="2.8" rx="0.5" fill="url(#ncg-mosque-1)" opacity="0.75" />
        <rect x="17" y="16.1" width="1.8" height="2.8" rx="0.5" fill="url(#ncg-mosque-1)" opacity="0.75" />
        <defs>
          {GLASS_BODY_0("ncg-mosque-0", 1.8, 22.2)}
          {DARK_ANCHOR("ncg-mosque-1", 0.2, 22.2)}
          {RIM("ncg-mosque-r", 1.8, 14.2)}
          {BLUR_FILTER("ncg-mosque-f")}
          <clipPath id="ncg-mosque-c1">
            <path d="M3.6 14.2h16.8v8H3.6Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── crescent ─ Adan / prayer times (moon + sparkle) ── */
  crescent: (
    <>
      <g fill="none">
        {/* crescent body — glass (centered at 12,12, larger radius) */}
        <path
          d="M17.8 14.2a7.2 7.2 0 1 1-6.6-10.4 5.8 5.8 0 0 0 6.6 10.4Z"
          fill="url(#ncg-crescent-0)"
          data-glass="origin"
        />
        <path
          d="M17.8 14.2a7.2 7.2 0 1 1-6.6-10.4 5.8 5.8 0 0 0 6.6 10.4Z"
          fill="url(#ncg-crescent-0)"
          data-glass="clone"
          filter="url(#ncg-crescent-f)"
          clipPath="url(#ncg-crescent-c1)"
        />
        <path
          d="M17.8 14.2a7.2 7.2 0 1 1-6.6-10.4 5.8 5.8 0 0 0 6.6 10.4Z"
          stroke="url(#ncg-crescent-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* sparkle next to the crescent — dark anchor (larger) */}
        <path
          d="M20.5 6.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z"
          fill="url(#ncg-crescent-1)"
        />
        <defs>
          {GLASS_BODY_0("ncg-crescent-0", 3.8, 21.4)}
          {DARK_ANCHOR("ncg-crescent-1", 6.2, 11.2)}
          {RIM("ncg-crescent-r", 3.8, 14)}
          {BLUR_FILTER("ncg-crescent-f")}
          <clipPath id="ncg-crescent-c1">
            <path d="M17.8 14.2a7.2 7.2 0 1 1-6.6-10.4 5.8 5.8 0 0 0 6.6 10.4Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── prayer-beads ─ Adkar (سبحة — 5 beads on a curved thread) ── */
  "prayer-beads": (
    <>
      <g fill="none">
        {/* curved thread — dark anchor (wider arc) */}
        <path
          d="M3.2 18.5C5.5 11.5 18.5 11.5 20.8 18.5"
          stroke="url(#ncg-prayer-beads-1)"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* 5 beads — glass bodies (larger, spread wider/taller) */}
        <circle cx="5.2" cy="16.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="origin" />
        <circle cx="5.2" cy="16.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="clone" filter="url(#ncg-prayer-beads-f)" clipPath="url(#ncg-prayer-beads-c1)" />
        <circle cx="5.2" cy="16.5" r="2.1" stroke="url(#ncg-prayer-beads-r)" strokeWidth=".6" data-glass="edge" fill="none" />
        <circle cx="8.8" cy="12.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="origin" />
        <circle cx="8.8" cy="12.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="clone" filter="url(#ncg-prayer-beads-f)" clipPath="url(#ncg-prayer-beads-c1)" />
        <circle cx="8.8" cy="12.5" r="2.1" stroke="url(#ncg-prayer-beads-r)" strokeWidth=".6" data-glass="edge" fill="none" />
        <circle cx="12" cy="11.2" r="2.4" fill="url(#ncg-prayer-beads-0)" data-glass="origin" />
        <circle cx="12" cy="11.2" r="2.4" fill="url(#ncg-prayer-beads-0)" data-glass="clone" filter="url(#ncg-prayer-beads-f)" clipPath="url(#ncg-prayer-beads-c1)" />
        <circle cx="12" cy="11.2" r="2.4" stroke="url(#ncg-prayer-beads-r)" strokeWidth=".65" data-glass="edge" fill="none" />
        <circle cx="15.2" cy="12.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="origin" />
        <circle cx="15.2" cy="12.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="clone" filter="url(#ncg-prayer-beads-f)" clipPath="url(#ncg-prayer-beads-c1)" />
        <circle cx="15.2" cy="12.5" r="2.1" stroke="url(#ncg-prayer-beads-r)" strokeWidth=".6" data-glass="edge" fill="none" />
        <circle cx="18.8" cy="16.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="origin" />
        <circle cx="18.8" cy="16.5" r="2.1" fill="url(#ncg-prayer-beads-0)" data-glass="clone" filter="url(#ncg-prayer-beads-f)" clipPath="url(#ncg-prayer-beads-c1)" />
        <circle cx="18.8" cy="16.5" r="2.1" stroke="url(#ncg-prayer-beads-r)" strokeWidth=".6" data-glass="edge" fill="none" />
        <defs>
          {GLASS_BODY_0("ncg-prayer-beads-0", 9, 19)}
          {DARK_ANCHOR("ncg-prayer-beads-1", 11.5, 18.5)}
          {RIM("ncg-prayer-beads-r", 9, 14)}
          {BLUR_FILTER("ncg-prayer-beads-f")}
          <clipPath id="ncg-prayer-beads-c1">
            <circle cx="12" cy="14" r="10" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── quran ─ open book (Mushaf) with bookmark ribbon ── */
  quran: (
    <>
      <g fill="none">
        {/* open book body — glass (wider, fills viewBox) */}
        <path
          d="M3.2 6L12 8l8.8-2v11.5l-8.8 2-8.8-2Z"
          fill="url(#ncg-quran-0)"
          data-glass="origin"
        />
        <path
          d="M3.2 6L12 8l8.8-2v11.5l-8.8 2-8.8-2Z"
          fill="url(#ncg-quran-0)"
          data-glass="clone"
          filter="url(#ncg-quran-f)"
          clipPath="url(#ncg-quran-c1)"
        />
        <path
          d="M3.2 6L12 8l8.8-2v11.5l-8.8 2-8.8-2Z"
          stroke="url(#ncg-quran-r)"
          strokeWidth=".75"
          data-glass="edge"
        />
        {/* spine line — dark anchor */}
        <line x1="12" y1="8" x2="12" y2="19.5" stroke="url(#ncg-quran-1)" strokeWidth="0.7" />
        {/* text lines on left page — dark anchor */}
        <line x1="5" y1="10" x2="10" y2="10.8" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        <line x1="5" y1="11.8" x2="10" y2="12.6" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        <line x1="5" y1="13.6" x2="10" y2="14.4" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        {/* text lines on right page — dark anchor */}
        <line x1="14" y1="10.8" x2="19" y2="10" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        <line x1="14" y1="12.6" x2="19" y2="11.8" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        <line x1="14" y1="14.4" x2="19" y2="13.6" stroke="url(#ncg-quran-1)" strokeWidth="0.5" opacity="0.7" />
        {/* bookmark ribbon — dark anchor (gold accent) */}
        <path
          d="M13.5 4.5h2v4l-1-.75-1 .75Z"
          fill="url(#ncg-quran-1)"
        />
        <defs>
          {GLASS_BODY_0("ncg-quran-0", 6, 19.5)}
          {DARK_ANCHOR("ncg-quran-1", 4.5, 19.5)}
          {RIM("ncg-quran-r", 6, 12)}
          {BLUR_FILTER("ncg-quran-f")}
          <clipPath id="ncg-quran-c1">
            <path d="M3.2 6L12 8l8.8-2v11.5l-8.8 2-8.8-2Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),

  /* ── giveaway ─ festive 3D gift box with ribbon & bow ── */
  giveaway: (
    <>
      <g fill="none">
        {/* gift box body (lower section) — glass */}
        <path
          d="M4.5 10.5h15v8a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 18.5v-8Z"
          fill="url(#ncg-giveaway-0)"
          data-glass="origin"
        />
        <path
          d="M4.5 10.5h15v8a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 18.5v-8Z"
          fill="url(#ncg-giveaway-0)"
          data-glass="clone"
          filter="url(#ncg-giveaway-f)"
          clipPath="url(#ncg-giveaway-c1)"
        />
        <path
          d="M4.5 10.5h15v8a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 18.5v-8Z"
          stroke="url(#ncg-giveaway-r)"
          strokeWidth=".75"
          data-glass="edge"
        />

        {/* lid (upper overlapping section) — glass */}
        <path
          d="M3.2 7a1.5 1.5 0 0 1 1.5-1.5h14.6A1.5 1.5 0 0 1 20.8 7v3.5H3.2V7Z"
          fill="url(#ncg-giveaway-0)"
          data-glass="origin"
        />
        <path
          d="M3.2 7a1.5 1.5 0 0 1 1.5-1.5h14.6A1.5 1.5 0 0 1 20.8 7v3.5H3.2V7Z"
          fill="url(#ncg-giveaway-0)"
          data-glass="clone"
          filter="url(#ncg-giveaway-f)"
          clipPath="url(#ncg-giveaway-c2)"
        />
        <path
          d="M3.2 7a1.5 1.5 0 0 1 1.5-1.5h14.6A1.5 1.5 0 0 1 20.8 7v3.5H3.2V7Z"
          stroke="url(#ncg-giveaway-r)"
          strokeWidth=".75"
          data-glass="edge"
        />

        {/* vertical ribbon down the center — dark anchor */}
        <path
          d="M10.8 5.5h2.4V21h-2.4V5.5Z"
          fill="url(#ncg-giveaway-1)"
        />

        {/* top bow loops and knot — dark anchor */}
        <path
          d="M12 5.5c-1.8-2-5.5-2.8-5.5-.8 0 1.8 3.5 1.6 5.5.8Zm0 0c1.8-2 5.5-2.8 5.5-.8 0 1.8-3.5 1.6-5.5.8Z"
          fill="url(#ncg-giveaway-1)"
        />
        <circle cx="12" cy="5.5" r="1.2" fill="url(#ncg-giveaway-1)" />

        {/* sparkle star at top right — crisp white glass accent */}
        <path
          d="M19.5 2.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5.5-1.3Z"
          fill="url(#ncg-giveaway-r)"
          opacity=".9"
        />

        <defs>
          {GLASS_BODY_0("ncg-giveaway-0", 5.5, 21)}
          {DARK_ANCHOR("ncg-giveaway-1", 2, 21)}
          {RIM("ncg-giveaway-r", 2.5, 12)}
          {BLUR_FILTER("ncg-giveaway-f")}
          <clipPath id="ncg-giveaway-c1">
            <path d="M4.5 10.5h15v8a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 18.5v-8Z" />
          </clipPath>
          <clipPath id="ncg-giveaway-c2">
            <path d="M3.2 7a1.5 1.5 0 0 1 1.5-1.5h14.6A1.5 1.5 0 0 1 20.8 7v3.5H3.2V7Z" />
          </clipPath>
        </defs>
      </g>
    </>
  ),
};

