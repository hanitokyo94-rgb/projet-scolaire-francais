import { motion } from "framer-motion";
import { isAuthenticated } from "@/lib/auth";
import flytLogo from "/drox.png";
export const Navbar = ({
  navigate,
  loading,
  handleLogin,
  mobileMenuOpen,
  setMobileMenuOpen,
}: any) => {
  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] as const }}
      className="fixed top-0 left-0 right-0 z-50 px-4 md:px-8 pt-4"
    >
      {" "}
      <div className="max-w-4xl mx-auto">
        {" "}
        <div className="flex items-center justify-between p-2 px-4 rounded-full bg-white/5 backdrop-blur-xl border border-white/10">
          {" "}
          <div className="flex items-center gap-2">
            {" "}
            <img
              src={flytLogo}
              alt="Drox"
              className="w-6 h-6"
              referrerPolicy="no-referrer"
            />{" "}
            <span className="font-bold text-base tracking-tight text-white hidden sm:block">
              drox
            </span>{" "}
          </div>{" "}
          <div className="hidden md:flex items-center gap-5">
            {" "}
            {[
              { label: "المميزات", href: "#features" },
              { label: "الأنظمة", href: "#systems" },
              { label: "الأسعار", href: "#pricing" },
              { label: "Docs", href: "#" },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-[13px] font-medium text-white/70 hover:text-white transition-colors relative group whitespace-nowrap"
              >
                {" "}
                {item.label}{" "}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-white transition-all group-hover:w-full" />{" "}
              </a>
            ))}{" "}
          </div>{" "}
          <div className="hidden md:flex items-center gap-2">
            {" "}
            {isAuthenticated() ? (
              <button
                onClick={() => navigate("/dashboard")}
                className="rounded-full px-4 py-1.5 text-[13px] font-semibold bg-white text-black hover:bg-white/90 transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
              >
                {" "}
                لوحة التحكم{" "}
              </button>
            ) : (
              <>
                {" "}
                <button
                  onClick={handleLogin}
                  className="text-[13px] font-medium text-white/70 hover:text-white transition-colors px-2 py-1.5 whitespace-nowrap"
                >
                  {" "}
                  تسجيل الدخول{" "}
                </button>{" "}
                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="rounded-full px-4 py-1.5 text-[13px] font-semibold bg-white text-black hover:bg-white/90 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 whitespace-nowrap"
                >
                  {" "}
                  {loading ? "جارٍ..." : "ابدأ مجاناً"}{" "}
                </button>{" "}
              </>
            )}{" "}
          </div>{" "}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden flex flex-col items-center justify-center w-8 h-8 gap-[5px]"
            aria-label="Toggle menu"
          >
            {" "}
            <span
              className={
                "block w-5 h-[2px] bg-white transition-all duration-300 " +
                (mobileMenuOpen ? "rotate-45 translate-y-[7px]" : "")
              }
            />{" "}
            <span
              className={
                "block w-5 h-[2px] bg-white transition-all duration-300 " +
                (mobileMenuOpen ? "opacity-0" : "")
              }
            />{" "}
            <span
              className={
                "block w-5 h-[2px] bg-white transition-all duration-300 " +
                (mobileMenuOpen ? "-rotate-45 -translate-y-[7px]" : "")
              }
            />{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </motion.nav>
  );
};
