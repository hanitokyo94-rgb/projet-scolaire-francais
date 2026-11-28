import { motion } from "framer-motion";
import { useScrollReveal } from "../hooks/useScrollReveal";
import type { ReactNode } from "react";
export default function DetailCard({
  tag,
  title,
  desc,
  bg,
  svg,
  textColor,
}: {
  tag: string;
  title: string;
  desc: string;
  bg: string;
  svg: ReactNode;
  textColor: string;
}) {
  const { ref, visible } = useScrollReveal(0.1);
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={visible ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6 }}
      className="rounded-3xl overflow-hidden mb-4"
      style={{ background: bg, color: textColor }}
    >
      {" "}
      <div className="p-7 flex flex-col md:flex-row gap-6 items-center">
        {" "}
        <div className="flex-1">
          {" "}
          <p className="text-xs font-semibold opacity-50 uppercase tracking-wider mb-2">
            {tag}
          </p>{" "}
          <h3 className="text-2xl font-bold leading-tight mb-3">{title}</h3>{" "}
          <p className="text-sm leading-relaxed opacity-70 max-w-sm">
            {desc}
          </p>{" "}
        </div>{" "}
        <div className="w-full md:w-64 h-48 flex-shrink-0">{svg}</div>{" "}
      </div>{" "}
    </motion.div>
  );
}
