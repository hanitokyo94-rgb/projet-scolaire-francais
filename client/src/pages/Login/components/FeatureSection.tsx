import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { FEATURES } from "./FeaturesData";
import { ORANGE } from "../constants";
export const FeatureSection = ({
  activeFeature,
  setActiveFeature,
  tabProgress,
  setTabProgress,
}: {
  activeFeature: number;
  setActiveFeature: (n: number) => void;
  tabProgress: number;
  setTabProgress: (n: number) => void;
}) => {
  return (
    <section id="features" style={{ background: "#000", padding: "96px 0" }}>
      {" "}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
        {" "}
        <div
          className="flex flex-col md:flex-row gap-8 justify-between items-stretch mb-14"
          style={{ textAlign: "right" }}
        >
          {" "}
          <div style={{ flex: "1 1 50%" }}>
            {" "}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 14px",
                borderRadius: 9999,
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 20,
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.5)",
              }}
            >
              {" "}
              ✦ الميزات الأساسية{" "}
            </div>{" "}
            <h2
              style={{
                fontSize: "clamp(26px, 3.8vw, 44px)",
                fontWeight: 900,
                color: "#fff",
                letterSpacing: "-1.8px",
                lineHeight: 1.1,
                margin: 0,
              }}
            >
              {" "}
              بوت واحد يدير
              <br />{" "}
              <span style={{ color: "rgba(255,255,255,0.3)" }}>
                سيرفرك بالكامل.
              </span>{" "}
            </h2>{" "}
          </div>{" "}
          <div
            style={{
              flex: "1 1 50%",
              display: "flex",
              alignItems: "flex-end",
              paddingBottom: 10,
            }}
          >
            {" "}
            <p
              style={{
                fontSize: 15,
                color: "rgba(255,255,255,0.35)",
                lineHeight: 1.8,
                maxWidth: 440,
                margin: 0,
              }}
            >
              {" "}
              Drox يجمع لك الوكيل الذكي، ونظام الحماية، ولوحات تذاكر الدعم،
              وتفاعل الأعضاء في مكان واحد لتتوقف عن التنقل وتدير مجتمعك
              باحترافية وسلاسة.{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginBottom: 32,
          }}
        >
          {" "}
          <div
            style={{
              display: "inline-flex",
              background: "rgba(255,255,255,0.04)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              border: "1px solid rgba(255,255,255,0.09)",
              borderRadius: 9999,
              padding: 5,
              gap: 3,
            }}
          >
            {" "}
            {FEATURES.map((f, i) => (
              <button
                key={f.id}
                onClick={() => {
                  setActiveFeature(i);
                  setTabProgress(0);
                }}
                style={{
                  position: "relative",
                  padding: "9px 24px",
                  borderRadius: 9999,
                  background: "none",
                  border: "none",
                  color: activeFeature === i ? "#fff" : "rgba(255,255,255,0.4)",
                  fontWeight: activeFeature === i ? 600 : 400,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "color 0.25s",
                  letterSpacing: "-0.2px",
                  overflow: "hidden",
                }}
              >
                {" "}
                {activeFeature === i && (
                  <motion.span
                    layoutId="glassTabPill"
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 9999,
                      background: "rgba(255,255,255,0.09)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      border: "1px solid rgba(255,255,255,0.14)",
                    }}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}{" "}
                {activeFeature === i && (
                  <span
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      height: 2,
                      background: ORANGE,
                      borderRadius: 9999,
                      zIndex: 2,
                      width: `${tabProgress}%`,
                      transition: "width 0.1s linear",
                    }}
                  />
                )}{" "}
                <span style={{ position: "relative", zIndex: 1 }}>
                  {f.label}
                </span>{" "}
              </button>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div
          style={{
            background: "#0C0C10",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: 28,
            overflow: "hidden",
            padding: "36px",
            width: "100%",
            height: 480,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          {" "}
          <AnimatePresence mode="wait">
            {" "}
            <motion.div
              key={activeFeature}
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -10 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {" "}
              {FEATURES[activeFeature].preview}{" "}
            </motion.div>{" "}
          </AnimatePresence>{" "}
        </div>{" "}
        <div
          className="flex items-center justify-between mt-8 select-none gap-4"
          style={{ direction: "rtl" }}
        >
          {" "}
          <button
            onClick={() => {
              setActiveFeature(
                activeFeature === 0 ? FEATURES.length - 1 : activeFeature - 1,
              );
              setTabProgress(0);
            }}
            className="w-11 h-11 rounded-full border border-white/8 hover:border-white/20 flex items-center justify-center text-white/50 hover:text-white transition-all cursor-pointer flex-shrink-0"
            style={{ background: "rgba(255,255,255,0.02)" }}
          >
            {" "}
            <ArrowRight className="w-4 h-4" />{" "}
          </button>{" "}
          <div
            style={{
              textAlign: "center",
              padding: "0 20px",
              flex: 1,
              maxWidth: 620,
              margin: "0 auto",
            }}
          >
            {" "}
            <p
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: ORANGE,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                margin: "0 0 4px",
              }}
            >
              {" "}
              ✦ {FEATURES[activeFeature].tag}{" "}
            </p>{" "}
            <p
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "#fff",
                lineHeight: 1.6,
                margin: 0,
              }}
            >
              {" "}
              {FEATURES[activeFeature].heading} —{" "}
              <span style={{ color: "rgba(255,255,255,0.4)", fontWeight: 400 }}>
                {FEATURES[activeFeature].sub}
              </span>{" "}
            </p>{" "}
          </div>{" "}
          <button
            onClick={() => {
              setActiveFeature(
                activeFeature === FEATURES.length - 1 ? 0 : activeFeature + 1,
              );
              setTabProgress(0);
            }}
            className="w-11 h-11 rounded-full border border-white/8 hover:border-white/20 flex items-center justify-center text-white/50 hover:text-white transition-all cursor-pointer flex-shrink-0"
            style={{ background: "rgba(255,255,255,0.02)" }}
          >
            {" "}
            <ArrowLeft className="w-4 h-4" />{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </section>
  );
};
