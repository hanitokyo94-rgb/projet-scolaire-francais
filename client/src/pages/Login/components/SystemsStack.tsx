import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { BotPreviewPlaceholder } from "./BotPreviewPlaceholder";
import { SYSTEMS_CARDS } from "./FeaturesData";
import { ORANGE } from "../constants";
export function SystemsCard({
  item,
  index,
}: {
  item: (typeof SYSTEMS_CARDS)[0];
  index: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-8% 0px" as any });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 72 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
      style={{
        maxWidth: 1200,
        margin: "0 auto 40px",
        padding: "0 24px",
        position: "sticky",
        top: `calc(120px + ${index * 36}px)`,
        zIndex: 10 + index,
        boxShadow:
          "0 -20px 40px rgba(0, 0, 0, 0.9), 0 20px 40px rgba(0,0,0,0.6)",
      }}
    >
      {" "}
      <div
        style={{
          borderRadius: 28,
          overflow: "hidden",
          background: "#0D0D0F",
          border: "1px solid rgba(255,255,255,0.07)",
          display: "grid",
          gridTemplateColumns: index % 2 === 0 ? "1fr 1.4fr" : "1.4fr 1fr",
        }}
      >
        {" "}
        <div
          style={{
            padding: "56px 52px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            order: index % 2 === 0 ? 1 : 2,
            borderLeft:
              index % 2 === 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
            borderRight:
              index % 2 !== 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
          }}
        >
          {" "}
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.08em",
              color: "rgba(255,255,255,0.35)",
              marginBottom: 20,
              display: "block",
            }}
          >
            {item.badge}
          </span>{" "}
          <h3
            style={{
              fontSize: "clamp(24px, 2.8vw, 40px)",
              fontWeight: 900,
              color: "#fff",
              letterSpacing: "-1.5px",
              lineHeight: 1.1,
              marginBottom: 18,
              whiteSpace: "pre-line",
            }}
          >
            {item.heading}
          </h3>{" "}
          <p
            style={{
              fontSize: 14,
              color: "rgba(255,255,255,0.38)",
              lineHeight: 1.8,
              marginBottom: 28,
              maxWidth: 290,
            }}
          >
            {item.desc}
          </p>{" "}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {" "}
            {item.bullets.map((b, bi) => (
              <div
                key={bi}
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                {" "}
                <div
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 9999,
                    background: ORANGE,
                    flexShrink: 0,
                  }}
                />{" "}
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: "rgba(255,255,255,0.55)",
                  }}
                >
                  {b}
                </span>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div
          style={{
            position: "relative",
            minHeight: 340,
            background: "#0A0A0C",
            order: index % 2 === 0 ? 2 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "36px",
          }}
        >
          {" "}
          {item.previewSrc ? (
            <img
              src={item.previewSrc}
              alt={item.badge}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top",
                opacity: 0.9,
                borderRadius: "16px",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            />
          ) : (
            <BotPreviewPlaceholder label={item.badge} aspect="auto" />
          )}{" "}
        </div>{" "}
      </div>{" "}
    </motion.div>
  );
}
export function SystemsStack() {
  return (
    <section
      id="systems"
      style={{ background: "#000", padding: "96px 0 120px" }}
    >
      {" "}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
        {" "}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 24,
            marginBottom: 72,
          }}
        >
          {" "}
          <div>
            {" "}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 12px",
                borderRadius: 9999,
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 18,
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.45)",
              }}
            >
              {" "}
              ✦ معاينة البوت{" "}
            </div>{" "}
            <h2
              style={{
                fontSize: "clamp(26px, 4vw, 50px)",
                fontWeight: 900,
                color: "#fff",
                letterSpacing: "-2px",
                lineHeight: 1.05,
                margin: 0,
              }}
            >
              {" "}
              اضبطه مرة.
              <br />{" "}
              <span style={{ color: "rgba(255,255,255,0.3)" }}>
                شغّله كما تريد.
              </span>{" "}
            </h2>{" "}
          </div>{" "}
          <p
            style={{
              color: "rgba(255,255,255,0.32)",
              maxWidth: 300,
              fontSize: 15,
              lineHeight: 1.75,
            }}
          >
            {" "}
            Drox مبني حتى تقضي وقتك مع مجتمعك — لا مع الإعدادات.{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      {SYSTEMS_CARDS.map((item, i) => (
        <SystemsCard key={i} item={item} index={i} />
      ))}{" "}
    </section>
  );
}
