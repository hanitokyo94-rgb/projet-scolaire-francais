import { useRef } from "react";
import { motion, useInView } from "framer-motion";
export function IntroPara({
  text,
  last = false,
}: {
  text: string;
  last?: boolean;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const isInView = useInView(ref, { once: false, margin: "-36% 0px -36% 0px" });
  return (
    <motion.p
      ref={ref}
      animate={{
        color: isInView ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.2)",
        fontWeight: isInView ? 600 : 400,
      }}
      transition={{ duration: 0.5, ease: "easeInOut" }}
      style={{
        fontSize: "clamp(17px, 1.45vw, 19px)",
        letterSpacing: "-0.15px",
        lineHeight: 1.72,
        marginBottom: last ? 0 : "1.8rem",
      }}
    >
      {" "}
      {text}{" "}
    </motion.p>
  );
}
