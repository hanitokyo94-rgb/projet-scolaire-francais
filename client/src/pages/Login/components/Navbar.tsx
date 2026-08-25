import { AnimatePresence, motion } from "framer-motion";
import { isAuthenticated } from "@/lib/auth";
import flytLogo from "/drox.png";

type NavbarProps = {
  navigate: (path: string) => void;
  loading: boolean;
  handleLogin: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
};

const navItems = [
  { label: "المميزات", href: "#features" },
  { label: "الأنظمة", href: "#systems" },
  { label: "الأسعار", href: "#pricing" },
  { label: "Docs", href: "/docs" },
];

export const Navbar = ({
  navigate,
  loading,
  handleLogin,
  mobileMenuOpen,
  setMobileMenuOpen,
}: NavbarProps) => {
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] as const }}
      className="fixed inset-x-0 top-0 z-50 px-4 pt-4 md:px-8"
    >
      <div className="mx-auto max-w-5xl">
        <div className="relative flex items-center justify-between rounded-[22px] border border-white/[0.14] bg-black/25 p-2 px-3 shadow-[0_12px_50px_rgba(0,0,0,0.18)] backdrop-blur-2xl sm:px-4">
          <a
            href="/"
            aria-label="Drox — الصفحة الرئيسية"
            className="flex items-center gap-2 rounded-full px-1 py-1 text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <img
              src={flytLogo}
              alt="Drox"
              className="h-7 w-7 rounded-lg"
              referrerPolicy="no-referrer"
            />
            <span className="hidden text-base font-bold tracking-tight sm:block">drox</span>
          </a>

          <div className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="group relative whitespace-nowrap rounded-md px-1 py-1 text-[13px] font-medium text-white/65 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {item.label}
                <span className="absolute inset-x-1 -bottom-0.5 h-px origin-right scale-x-0 bg-white transition-transform duration-200 group-hover:origin-left group-hover:scale-x-100" />
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated() ? (
              <button
                onClick={() => navigate("/dashboard")}
                className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-black transition-all hover:scale-[1.02] hover:bg-white/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                لوحة التحكم
              </button>
            ) : (
              <>
                <button
                  onClick={handleLogin}
                  className="rounded-full px-3 py-2 text-[13px] font-medium text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  تسجيل الدخول
                </button>
                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-black transition-all hover:scale-[1.02] hover:bg-white/90 active:scale-[0.98] disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  {loading ? "جارٍ..." : "ابدأ مجاناً"}
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-9 w-9 flex-col items-center justify-center gap-[5px] rounded-full border border-white/10 bg-white/[0.06] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 md:hidden"
            aria-label={mobileMenuOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            <span className={`block h-[2px] w-4 bg-white transition-all duration-200 ${mobileMenuOpen ? "translate-y-[7px] rotate-45" : ""}`} />
            <span className={`block h-[2px] w-4 bg-white transition-all duration-200 ${mobileMenuOpen ? "opacity-0" : ""}`} />
            <span className={`block h-[2px] w-4 bg-white transition-all duration-200 ${mobileMenuOpen ? "-translate-y-[7px] -rotate-45" : ""}`} />
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-navigation"
              role="menu"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="mt-2 overflow-hidden rounded-[22px] border border-white/[0.14] bg-[#111]/90 p-2 shadow-2xl backdrop-blur-2xl md:hidden"
            >
              <div className="grid gap-1">
                {navItems.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    role="menuitem"
                    onClick={closeMobileMenu}
                    className="rounded-xl px-4 py-3 text-right text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
              <div className="mt-2 border-t border-white/10 pt-2">
                {isAuthenticated() ? (
                  <button
                    onClick={() => {
                      closeMobileMenu();
                      navigate("/dashboard");
                    }}
                    className="w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    لوحة التحكم
                  </button>
                ) : (
                  <div className="grid gap-2">
                    <button
                      onClick={() => {
                        closeMobileMenu();
                        handleLogin();
                      }}
                      className="w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      تسجيل الدخول
                    </button>
                    <button
                      onClick={() => {
                        closeMobileMenu();
                        handleLogin();
                      }}
                      disabled={loading}
                      className="w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      {loading ? "جارٍ التحميل..." : "ابدأ مجاناً"}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.nav>
  );
};
