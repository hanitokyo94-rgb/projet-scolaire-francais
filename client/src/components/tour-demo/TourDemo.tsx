import { useState, useCallback, useEffect, type CSSProperties } from "react";
import { STEPS } from "./steps";
const ORANGE = "#ffffff";
export function TourDemo({
  onClose,
  lang = "ar",
}: {
  onClose: () => void;
  lang?: string;
}) {
  const [step, setStep] = useState(0);
  const [cursorX, setCursorX] = useState(50);
  const [cursorY, setCursorY] = useState(44);
  const [isClicking, setIsClicking] = useState(false);
  const [clickKey, setClickKey] = useState(0);
  const [showCard, setShowCard] = useState(false);
  const savedTheme = localStorage.getItem("app-theme");
  const isDark = savedTheme === null ? true : savedTheme === "dark";
  const goToStep = useCallback((idx: number) => {
    const s = STEPS[idx];
    setShowCard(false);
    setStep(idx);
    if (s.action === "open-sidebar") {
      window.dispatchEvent(
        new CustomEvent("tour-sidebar", { detail: { open: true } }),
      );
    } else if (s.action === "close-sidebar") {
      window.dispatchEvent(
        new CustomEvent("tour-sidebar", { detail: { open: false } }),
      );
    }
    const moveDly = s.action ? 200 : 50;
    setTimeout(() => {
      setCursorX(s.cx);
      setCursorY(s.cy);
    }, moveDly);
    if (s.click) {
      setTimeout(() => {
        setIsClicking(true);
        setClickKey((k) => k + 1);
        setTimeout(() => setIsClicking(false), 400);
      }, moveDly + 900);
    }
    setTimeout(() => setShowCard(true), moveDly + (s.click ? 1400 : 1050));
  }, []);
  useEffect(() => {
    goToStep(0);
  }, [goToStep]);
  const handleNext = () => {
    if (step < STEPS.length - 1) {
      goToStep(step + 1);
    } else {
      handleClose();
    }
  };
  const handlePrev = () => {
    if (step > 0) goToStep(step - 1);
  };
  const handleClose = () => {
    window.dispatchEvent(
      new CustomEvent("tour-sidebar", { detail: { open: false } }),
    );
    onClose();
  };
  const s = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const getCardStyle = (): CSSProperties => {
    const base: CSSProperties = {
      position: "fixed",
      width: 348,
      maxWidth: "calc(100vw - 24px)",
      zIndex: 10002,
      transition: "opacity 0.35s ease, transform 0.35s ease",
      opacity: showCard ? 1 : 0,
      transform: showCard
        ? "translateY(0) scale(1)"
        : "translateY(10px) scale(0.96)",
      pointerEvents: showCard ? "all" : "none",
    };
    if (s.side === "center") {
      return {
        ...base,
        left: "50%",
        top: "50%",
        marginLeft: -174,
        marginTop: -160,
      };
    }
    if (s.side === "right") {
      const l = Math.min(s.cx + 4, 58);
      const t = Math.max(8, Math.min(68, s.cy - 10));
      return { ...base, left: `${l}vw`, top: `${t}vh` };
    }
    const r = Math.max(2, 100 - s.cx + 2);
    const t = Math.max(8, Math.min(68, s.cy - 10));
    return { ...base, right: `${r}vw`, top: `${t}vh` };
  };
  const ar = lang !== "en";
  return (
    <>
      {" "}
      <style>{` @keyframes tour-ripple { 0% { transform: scale(0.2); opacity: 0.9; } 100%{ transform: scale(3); opacity: 0; } } @keyframes tour-cursor-glow { 0%,100% { filter: drop-shadow(0 0 5px ${ORANGE}88); } 50% { filter: drop-shadow(0 0 14px ${ORANGE}cc); } } `}</style>{" "}
      <div className="fixed inset-0 z-[9999]" style={{ pointerEvents: "all" }}>
        {" "}
        <div
          className="absolute inset-0"
          style={{
            background: "rgba(0,0,0,0.50)",
            backdropFilter: "blur(1.5px)",
          }}
        />{" "}
        <div
          style={{
            position: "fixed",
            left: `${cursorX}vw`,
            top: `${cursorY}vh`,
            transition:
              "left 0.95s cubic-bezier(0.4,0,0.2,1), top 0.95s cubic-bezier(0.4,0,0.2,1), transform 0.15s",
            transform: isClicking ? "scale(0.68)" : "scale(1)",
            transformOrigin: "4px 4px",
            zIndex: 10003,
            pointerEvents: "none",
          }}
        >
          {" "}
          <svg
            width="26"
            height="30"
            viewBox="0 0 26 30"
            fill="none"
            style={{ animation: "tour-cursor-glow 2.2s ease-in-out infinite" }}
          >
            {" "}
            <path
              d="M3 2L3 24L8.5 17.5L12.5 26L16 24L12 16H21L3 2Z"
              fill={ORANGE}
              stroke="white"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />{" "}
          </svg>{" "}
          {isClicking && (
            <div
              key={clickKey}
              style={{
                position: "absolute",
                top: -6,
                left: -6,
                width: 38,
                height: 38,
                borderRadius: "50%",
                background: `${ORANGE}33`,
                border: `2px solid ${ORANGE}`,
                animation: "tour-ripple 0.55s ease-out forwards",
                pointerEvents: "none",
              }}
            />
          )}{" "}
        </div>{" "}
        <div style={getCardStyle()}>
          {" "}
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: isDark ? "#141312" : "#FFFFFF",
              border: `1px solid ${isDark ? "#282624" : "#E8E3DD"}`,
              boxShadow:
                "0 20px 48px rgba(0,0,0,0.35), 0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            {" "}
            <div
              style={{
                height: 3,
                background: `linear-gradient(90deg, ${ORANGE} 0%, #FB923C 100%)`,
              }}
            />{" "}
            <div className="p-5">
              {" "}
              <div className="flex items-start gap-3 mb-3">
                {" "}
                <span
                  className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl text-lg"
                  style={{ background: `${ORANGE}10` }}
                >
                  {" "}
                  {s.icon}{" "}
                </span>{" "}
                <div className="flex-1 min-w-0">
                  {" "}
                  <div className="flex items-center justify-between mb-0.5">
                    {" "}
                    <span
                      className="text-[9px] font-bold uppercase tracking-[0.1em]"
                      style={{ color: isDark ? "#E55A38" : "#C8300B" }}
                    >
                      {" "}
                      {step === 0
                        ? ar
                          ? "الترحيب"
                          : "Welcome"
                        : ar
                          ? `خطوة ${step + 1} من ${STEPS.length}`
                          : `Step ${step + 1} of ${STEPS.length}`}{" "}
                    </span>{" "}
                    {step > 0 && (
                      <button
                        onClick={handleClose}
                        className="text-[10.5px] font-medium transition-opacity hover:opacity-75"
                        style={{ color: isDark ? "#8A847F" : "#9C958E" }}
                      >
                        {" "}
                        {ar ? "تخطي" : "Skip"}{" "}
                      </button>
                    )}{" "}
                  </div>{" "}
                  <h3
                    className="text-[14.5px] font-bold leading-tight"
                    dir={ar ? "rtl" : "ltr"}
                    style={{ color: isDark ? "#ECE8E2" : "#1C1B1A" }}
                  >
                    {" "}
                    {ar ? s.title.ar : s.title.en}{" "}
                  </h3>{" "}
                </div>{" "}
              </div>{" "}
              <div
                style={{
                  height: 1,
                  background: isDark ? "#22201E" : "#F2ECE6",
                  margin: "0 0 10px",
                }}
              />{" "}
              <p
                className="text-[12.5px] leading-relaxed whitespace-pre-line mb-1"
                dir="rtl"
                style={{ color: isDark ? "#C5C0B8" : "#3C3835" }}
              >
                {" "}
                {s.desc.ar}{" "}
              </p>{" "}
              <p
                className="text-[11px] leading-relaxed whitespace-pre-line"
                dir="ltr"
                style={{
                  color: isDark ? "#7A746E" : "#9A938C",
                  fontStyle: "italic",
                }}
              >
                {" "}
                {s.desc.en}{" "}
              </p>{" "}
              <div className="flex items-center justify-center gap-1 mt-4 mb-3">
                {" "}
                {STEPS.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goToStep(i)}
                    title={`${ar ? "خطوة" : "Step"} ${i + 1}`}
                    style={{
                      width: i === step ? 18 : 5,
                      height: 5,
                      borderRadius: 2.5,
                      background:
                        i === step
                          ? ORANGE
                          : i < step
                            ? `${ORANGE}44`
                            : isDark
                              ? "#2E2C2A"
                              : "#E2DDD7",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      transition: "all 0.25s ease",
                      flexShrink: 0,
                    }}
                  />
                ))}{" "}
              </div>{" "}
              {step === 0 ? (
                <div className="flex flex-col gap-1.5 mt-2">
                  {" "}
                  <button
                    onClick={handleNext}
                    className="w-full py-2 rounded-[10px] text-[12.5px] font-bold text-white transition-all hover:opacity-90"
                    style={{
                      background: `linear-gradient(135deg, ${ORANGE} 0%, #EA580C 100%)`,
                      boxShadow: `0 3px 10px ${ORANGE}33`,
                    }}
                  >
                    {" "}
                    {ar
                      ? "ابدأ الجولة التوجيهية 🚀"
                      : "Start Guided Tour 🚀"}{" "}
                  </button>{" "}
                  <button
                    onClick={handleClose}
                    className="w-full py-2 rounded-[10px] text-[12.5px] font-semibold transition-all border"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.02)" : "#FCFAF9",
                      color: isDark ? "#A59F99" : "#6E6862",
                      borderColor: isDark ? "#282624" : "#E2DDD7",
                    }}
                  >
                    {" "}
                    {ar ? "تخطي الشرح وإلغائه" : "Skip & Cancel Tour"}{" "}
                  </button>{" "}
                </div>
              ) : (
                <div className="flex gap-2">
                  {" "}
                  {step > 0 && (
                    <button
                      onClick={handlePrev}
                      className="flex-shrink-0 px-3.5 py-2 rounded-[10px] text-[12.5px] font-semibold transition-all"
                      style={{
                        background: isDark ? "#22201E" : "#F5EFE9",
                        color: isDark ? "#C5C0B8" : "#5C5650",
                        border: `1px solid ${isDark ? "#2A2826" : "#E2DDD7"}`,
                      }}
                    >
                      {" "}
                      {ar ? "← السابق" : "← Prev"}{" "}
                    </button>
                  )}{" "}
                  <button
                    onClick={handleNext}
                    className="flex-1 py-2 rounded-[10px] text-[12.5px] font-bold text-white transition-all hover:opacity-90"
                    style={{
                      background: `linear-gradient(135deg, ${ORANGE} 0%, #EA580C 100%)`,
                      boxShadow: `0 3px 10px ${ORANGE}33`,
                    }}
                  >
                    {" "}
                    {isLast
                      ? ar
                        ? "ابدأ الآن! 🚀"
                        : "Let's Go! 🚀"
                      : ar
                        ? "التالي ←"
                        : "Next →"}{" "}
                  </button>{" "}
                </div>
              )}{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </>
  );
}
