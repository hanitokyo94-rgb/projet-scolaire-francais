import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { getSession } from "@/lib/auth";
import { api } from "@/lib/api";
import { TourDemo } from "./TourDemo";
export function TourManager() {
  const [location] = useLocation();
  const [showTour, setShowTour] = useState(false);
  const [showIdlePrompt, setShowIdlePrompt] = useState(false);
  const [lang, setLang] = useState(
    () => localStorage.getItem("ui-lang") || "ar",
  );
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasShownIdleRef = useRef(false);
  const savedTheme = localStorage.getItem("app-theme");
  const isDark = savedTheme === null ? true : savedTheme === "dark";
  // null = still loading preferences; only start the tour once the server
  // confirms the user has NOT finished it (prevents the flash-of-tour race).
  const [tourDone, setTourDone] = useState<boolean | null>(null);
  const session = getSession();
  useEffect(() => {
    const fetchPref = async () => {
      try {
        if (!session?.token) return;
        const res = await api.get("/user/preferences");
        if (res.data?.tourFinished) {
          setTourDone(true);
        } else {
          setTourDone(false);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchPref();
  }, [session?.token]);
  useEffect(() => {
    const h = (e: any) => setLang(e.detail?.lang || "ar");
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const isDashboard =
    location.startsWith("/dashboard") ||
    location === "/settings" ||
    location === "/notifications";
  useEffect(() => {
    if (!isDashboard || tourDone !== false) return;
    const t = setTimeout(() => setShowTour(true), 2000);
    return () => clearTimeout(t);
  }, [isDashboard, tourDone]);
  const resetIdleTimer = useCallback(() => {
    if (hasShownIdleRef.current || showTour) return;
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(
      () => {
        if (tourDone && isDashboard && !hasShownIdleRef.current) {
          hasShownIdleRef.current = true;
          setShowIdlePrompt(true);
        }
      },
      4 * 60 * 1000,
    );
  }, [showTour, isDashboard, tourDone]);
  useEffect(() => {
    const events = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((e) =>
      window.addEventListener(e, resetIdleTimer, { passive: true }),
    );
    resetIdleTimer();
    return () => {
      events.forEach((e) => window.removeEventListener(e, resetIdleTimer));
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleTimer]);
  const ar = lang !== "en";
  const ORANGE = "#ffffff";
  return (
    <>
      {" "}
      {showTour && (
        <TourDemo
          lang={lang}
          onClose={async () => {
            setShowTour(false);
            setTourDone(true);
            try {
              if (session?.token) {
                await api.post("/user/preferences", { tourFinished: true });
              }
            } catch (err) {
              console.error(err);
            }
          }}
        />
      )}{" "}
      {showIdlePrompt && !showTour && (
        <div
          className="fixed bottom-6 right-6 z-[9998] rounded-2xl overflow-hidden"
          style={{
            background: isDark ? "#141312" : "#FFFFFF",
            border: `1px solid ${isDark ? "#282624" : "#E8E3DD"}`,
            boxShadow:
              "0 20px 56px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.12)",
            width: 312,
            animation: "tour-idle-in 0.4s ease forwards",
          }}
        >
          {" "}
          <style>{` @keyframes tour-idle-in { from { opacity:0; transform: translateY(16px); } to { opacity:1; transform: translateY(0); } } `}</style>{" "}
          <div
            style={{
              height: 3,
              background: `linear-gradient(90deg, ${ORANGE}, #48aeff)`,
            }}
          />{" "}
          <div className="p-4">
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <span className="text-lg">😊</span>{" "}
              <p
                className="text-[13px] font-bold"
                dir="rtl"
                style={{ color: isDark ? "#ECE8E2" : "#1C1B1A" }}
              >
                {" "}
                تبدو تائهاً في استخدام البوت؟{" "}
              </p>{" "}
            </div>{" "}
            <p
              className="text-[11.5px] mb-3"
              style={{
                color: isDark ? "#7A746E" : "#8A847F",
                fontStyle: "italic",
              }}
            >
              {" "}
              Feeling lost? Would you like a quick tour?{" "}
            </p>{" "}
            <div className="flex gap-2">
              {" "}
              <button
                onClick={() => {
                  setShowIdlePrompt(false);
                  setShowTour(true);
                }}
                className="flex-1 py-2 rounded-[10px] text-[12px] font-bold text-white transition-opacity hover:opacity-90"
                style={{ background: ORANGE }}
              >
                {" "}
                {ar ? "نعم، أرني الشرح" : "Yes, show me"}{" "}
              </button>{" "}
              <button
                onClick={() => setShowIdlePrompt(false)}
                className="px-3 py-2 rounded-[10px] text-[12px] font-medium transition-opacity hover:opacity-70"
                style={{
                  background: isDark ? "#22201E" : "#F5EFE9",
                  color: isDark ? "#7A746E" : "#6E6862",
                  border: `1px solid ${isDark ? "#2A2826" : "#E2DDD7"}`,
                }}
              >
                {" "}
                {ar ? "لا، شكراً" : "No thanks"}{" "}
              </button>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </>
  );
}
