import React, { useRef } from "react";
import { motion, useInView } from "framer-motion"; // ─── Spring config ────────────────────────────────────────────────────────────
export const EASE = [0.16, 1, 0.3, 1] as const; // ─── Section reveal wrapper ───────────────────────────────────────────────────
export function Reveal({
  children,
  className,
  style,
  id,
  margin = "-12% 0px -12% 0px",
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  margin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: margin as any });
  return (
    <motion.section
      id={id}
      ref={ref}
      initial={{ opacity: 0, y: 46, filter: "blur(8px)" }}
      animate={isInView ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
      transition={{ duration: 1, ease: EASE }}
      className={className}
      style={style}
    >
      {" "}
      {children}{" "}
    </motion.section>
  );
} // ─── Simple fade-up on viewport enter ────────────────────────────────────────
export function FadeUp({
  children,
  delay = 0,
  className,
  style,
  distance = 28,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
  distance?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: distance, filter: "blur(4px)" }}
      animate={isInView ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
      transition={{ duration: 0.85, delay, ease: EASE }}
      className={className}
      style={style}
    >
      {" "}
      {children}{" "}
    </motion.div>
  );
} // ─── Staggered grid reveal ────────────────────────────────────────────────────
export const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } },
};
export const staggerChild = {
  hidden: { opacity: 0, y: 24, filter: "blur(4px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.7, ease: EASE },
  },
};
export function StaggerGrid({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      style={style}
      variants={staggerParent}
      initial="hidden"
      animate={isInView ? "show" : "hidden"}
    >
      {" "}
      {children}{" "}
    </motion.div>
  );
}
