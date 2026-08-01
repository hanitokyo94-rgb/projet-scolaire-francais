import { motion } from "framer-motion";
export const Footer = ({ flytLogo }: { flytLogo: any }) => {
  return (
    <footer
      className="relative pt-24 pb-12 px-6"
      style={{ background: "#000" }}
    >
      {" "}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{ background: "rgba(255,255,255,0.06)" }}
      />{" "}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
        {" "}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-16 mb-16">
          {" "}
          <div className="flex-shrink-0">
            {" "}
            <div className="flex items-center gap-3">
              {" "}
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "#fff" }}
              >
                {" "}
                <img src={flytLogo} className="w-6 h-6" alt="Drox" />{" "}
              </div>{" "}
              <p className="font-extrabold text-2xl tracking-tight text-white">
                drox
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-x-12 gap-y-10 text-sm flex-1 lg:max-w-2xl lg:justify-end"
            style={{ direction: "ltr" }}
          >
            {" "}
            {[
              {
                heading: "Product",
                links: [
                  { label: "About", href: "#" },
                  { label: "Pricing", href: "#pricing" },
                  { label: "Blog", href: "#" },
                  { label: "Contact", href: "#" },
                  { label: "Changelog", href: "#" },
                ],
              },
              {
                heading: "Legal",
                links: [
                  { label: "Terms of use", href: "#" },
                  { label: "Privacy policy", href: "#" },
                  { label: "Cookie Policy", href: "#" },
                ],
              },
              {
                heading: "Compare",
                links: [
                  { label: "Skool", href: "#" },
                  { label: "Circle", href: "#" },
                  { label: "Mighty Networks", href: "#" },
                ],
              },
            ].map((col) => (
              <div key={col.heading} className="flex flex-col gap-3 text-left">
                {" "}
                <p className="font-bold text-xs uppercase tracking-widest mb-1 text-white/50">
                  {col.heading}
                </p>{" "}
                {col.links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    className="text-[13px] text-white/40 hover:text-white transition-colors duration-200"
                  >
                    {l.label}
                  </a>
                ))}{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div
          className="pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs select-none"
          style={{
            borderTop: "1px solid rgba(255,255,255,0.06)",
            color: "rgba(255,255,255,0.25)",
          }}
        >
          {" "}
          <p>صُنع لمجتمعات Discord العربية 🛡️</p>{" "}
          <p>.Drox AI 2026. All rights reserved ©</p>{" "}
        </div>{" "}
      </div>{" "}
    </footer>
  );
};
