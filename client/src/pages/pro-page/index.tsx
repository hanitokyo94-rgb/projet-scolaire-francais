import { useState } from "react";
import { useLocation } from "wouter";
import { getSession } from "@/lib/auth";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, ChevronLeft, X } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { ORANGE, ORANGE_SOFT, ORANGE_MID, ORANGE_BORDER } from "./constants";
import { getPROSlides, getMAXSlides } from "./content";
/* ─── Helpers ─── */ export function skipProModal() {
  const session = getSession();
  const userId = session?.user?.id || "guest";
  localStorage.setItem(`pro_modal_skipped_${userId}`, "1");
}
export function isProModalSkipped(): boolean {
  const session = getSession();
  const userId = session?.user?.id || "guest";
  return !!localStorage.getItem(`pro_modal_skipped_${userId}`);
}
/* ─── Component ─── */ interface ProModalProps {
  lang: string;
  onClose: () => void;
  planType?: "PRO" | "MAX";
  accessDeniedPage?: string;
}
export default function ProModal({
  lang,
  onClose,
  planType = "PRO",
  accessDeniedPage,
}: ProModalProps) {
  const { isDark, colors } = useAppTheme();
  const isAr = lang === "ar";
  const isMax = planType === "MAX";
  const SLIDES = isMax ? getMAXSlides(isDark) : getPROSlides(isDark);
  const [slide, setSlide] = useState(0);
  const [direction, setDirection] = useState(1);
  const [, navigate] = useLocation();
  const current = SLIDES[slide];
  const isFirst = slide === 0;
  const isLast = slide === SLIDES.length - 1;
  const go = (dir: number) => {
    const next = slide + dir;
    if (next < 0 || next >= SLIDES.length) return;
    setDirection(dir);
    setSlide(next);
  };
  const handleSkip = () => {
    skipProModal();
    onClose();
  };
  const handleEnter = () => {
    if (!isLast) {
      go(1);
    } else {
      handleSkip();
      navigate("/dashboard/membership");
    }
  };
  const variants = {
    enter: (d: number) => ({ x: d > 0 ? 60 : -60, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d > 0 ? -60 : 60, opacity: 0 }),
  };
  const cardBg = colors.card;
  const textMain = colors.text;
  const textSub = colors.sub;
  const borderColor = colors.border;
  if (accessDeniedPage) {
    return (
      <AnimatePresence>
        {" "}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-4"
          style={{ background: "rgba(0,0,0,0.6)" }}
          onClick={onClose}
        >
          {" "}
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl p-6 space-y-5 text-center"
            style={{ background: cardBg, border: `1px solid ${ORANGE_BORDER}` }}
            dir={isAr ? "rtl" : "ltr"}
          >
            {" "}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full transition-colors"
              style={{ background: ORANGE_SOFT, color: ORANGE }}
            >
              {" "}
              <X className="w-3.5 h-3.5" />{" "}
            </button>{" "}
            <div className="flex justify-center pt-2">
              {" "}
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{
                  background: ORANGE_SOFT,
                  border: `1px solid ${ORANGE_BORDER}`,
                }}
              >
                {" "}
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-8 h-8"
                  stroke={ORANGE}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {" "}
                  <rect x="3" y="11" width="18" height="11" rx="2" />{" "}
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />{" "}
                </svg>{" "}
              </div>{" "}
            </div>{" "}
            <div className="space-y-2">
              {" "}
              <p
                className="text-[10px] font-bold tracking-[0.18em] uppercase"
                style={{ color: ORANGE }}
              >
                {" "}
                {isAr ? "لا توجد صلاحية" : "Access Denied"}{" "}
              </p>{" "}
              <h2 className="text-lg font-bold" style={{ color: textMain }}>
                {" "}
                {isAr ? "ليس لديك إمكانية الدخول إلى" : "You can't access"}{" "}
              </h2>{" "}
              <p className="text-base font-semibold" style={{ color: ORANGE }}>
                {accessDeniedPage}
              </p>{" "}
              <p className="text-sm pt-1" style={{ color: textSub }}>
                {" "}
                {isAr
                  ? "هذه الصفحة تتطلب اشتراك MAX للوصول إليها."
                  : "This page requires a MAX subscription to access."}{" "}
              </p>{" "}
            </div>{" "}
            <div className="space-y-2 pt-1">
              {" "}
              <button
                onClick={() => {
                  onClose();
                  navigate("/dashboard/membership");
                }}
                className="w-full py-3 rounded-2xl text-sm font-bold text-white transition-all hover:opacity-90"
                style={{ background: ORANGE }}
              >
                {" "}
                {isAr ? "الترقية إلى MAX ∞" : "Upgrade to MAX ∞"}{" "}
              </button>{" "}
              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-2xl text-sm font-medium transition-colors"
                style={{ color: textSub }}
              >
                {" "}
                {isAr ? "إغلاق" : "Close"}{" "}
              </button>{" "}
            </div>{" "}
          </motion.div>{" "}
        </motion.div>{" "}
      </AnimatePresence>
    );
  }
  return (
    <AnimatePresence>
      {" "}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-4"
        style={{ background: "rgba(0,0,0,0.55)" }}
        onClick={handleSkip}
      >
        {" "}
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 50, opacity: 0 }}
          transition={{ type: "spring", damping: 28, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl"
          style={{
            background: cardBg,
            border: `1px solid ${isMax ? ORANGE_BORDER : borderColor}`,
          }}
          dir={isAr ? "rtl" : "ltr"}
        >
          {" "}
          {/* Top bar */}{" "}
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            {" "}
            <button
              onClick={handleSkip}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors"
              style={{ background: ORANGE_SOFT, color: ORANGE }}
            >
              {" "}
              <X className="w-3.5 h-3.5" />{" "}
            </button>{" "}
            <div className="flex items-center gap-1.5">
              {" "}
              <span
                className="text-[10px] font-bold tracking-[0.18em] uppercase"
                style={{ color: textSub }}
              >
                {" "}
                {isAr ? "ترقية إلى" : "Upgrade to"}{" "}
              </span>{" "}
              <span
                className="text-[10px] font-bold tracking-[0.18em] px-2 py-0.5 rounded-full uppercase text-white"
                style={{ background: ORANGE }}
              >
                {" "}
                {isMax ? "MAX ∞" : "PRO"}{" "}
              </span>{" "}
            </div>{" "}
            <span className="text-[10px] font-mono" style={{ color: textSub }}>
              {" "}
              {slide + 1}/{SLIDES.length}{" "}
            </span>{" "}
          </div>{" "}
          {/* Illustration area */}{" "}
          <div
            className="relative mx-4 rounded-2xl overflow-hidden"
            style={{
              height: 190,
              background: isDark
                ? isMax
                  ? "rgba(232,56,13,0.05)"
                  : "rgba(255,255,255,0.025)"
                : isMax
                  ? "rgba(232,56,13,0.04)"
                  : "rgba(0,0,0,0.03)",
              border: `1px solid ${isMax ? ORANGE_BORDER : borderColor}`,
            }}
          >
            {" "}
            <AnimatePresence custom={direction} mode="wait">
              {" "}
              <motion.div
                key={slide}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.32, 0, 0.67, 0] }}
                className="absolute inset-0 p-3"
              >
                {" "}
                {current.illustration}{" "}
              </motion.div>{" "}
            </AnimatePresence>{" "}
            {/* Tag badge */}{" "}
            <div className="absolute top-3 left-3">
              {" "}
              <span
                className="text-[9px] font-mono font-bold tracking-widest uppercase px-2 py-0.5 rounded-full border"
                style={{
                  color: ORANGE,
                  background: ORANGE_SOFT,
                  borderColor: ORANGE_BORDER,
                }}
              >
                {" "}
                {isAr ? current.tagAr : current.tagEn}{" "}
              </span>{" "}
            </div>{" "}
          </div>{" "}
          {/* Text content */}{" "}
          <div className="px-5 pt-4 pb-2" style={{ minHeight: 90 }}>
            {" "}
            <AnimatePresence custom={direction} mode="wait">
              {" "}
              <motion.div
                key={slide}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: [0.32, 0, 0.67, 0] }}
                className={isAr ? "text-right" : "text-left"}
              >
                {" "}
                <h3
                  className="text-base font-semibold leading-snug"
                  style={{ color: textMain }}
                >
                  {" "}
                  {isAr ? current.titleAr : current.titleEn}{" "}
                </h3>{" "}
                <p
                  className="text-xs mt-1.5 leading-relaxed"
                  style={{ color: textSub }}
                >
                  {" "}
                  {isAr ? current.descAr : current.descEn}{" "}
                </p>{" "}
              </motion.div>{" "}
            </AnimatePresence>{" "}
          </div>{" "}
          {/* Dots */}{" "}
          <div className="flex items-center justify-center gap-1.5 py-3">
            {" "}
            {SLIDES.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  setDirection(i > slide ? 1 : -1);
                  setSlide(i);
                }}
                className="rounded-full transition-all duration-300"
                style={{
                  width: i === slide ? 20 : 6,
                  height: 6,
                  background:
                    i === slide
                      ? ORANGE
                      : isDark
                        ? "rgba(255,255,255,0.15)"
                        : "rgba(0,0,0,0.12)",
                }}
              />
            ))}{" "}
          </div>{" "}
          {/* Actions */}{" "}
          <div className="px-4 pb-5 flex items-center gap-2">
            {" "}
            <button
              onClick={() => go(-1)}
              disabled={isFirst}
              className="w-10 h-10 rounded-xl flex items-center justify-center transition-all"
              style={{
                border: `1px solid ${isFirst ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)") : ORANGE_MID}`,
                color: isFirst
                  ? isDark
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.15)"
                  : ORANGE,
                cursor: isFirst ? "default" : "pointer",
              }}
            >
              {" "}
              {isAr ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}{" "}
            </button>{" "}
            <button
              onClick={handleSkip}
              className="flex-1 h-10 rounded-xl text-xs transition-all"
              style={{
                border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)"}`,
                color: textSub,
              }}
            >
              {" "}
              {isAr ? "تخطي" : "Skip"}{" "}
            </button>{" "}
            <button
              onClick={handleEnter}
              data-testid="button-pro-enter"
              className="flex-[1.8] h-10 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 text-white hover:opacity-90"
              style={{ background: ORANGE }}
            >
              {" "}
              {isLast
                ? isAr
                  ? "اشترك"
                  : "Subscribe"
                : isAr
                  ? "التالي"
                  : "Next"}{" "}
              {isAr ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}{" "}
            </button>{" "}
          </div>{" "}
        </motion.div>{" "}
      </motion.div>{" "}
    </AnimatePresence>
  );
}
