import type { MouseEvent as ReactMouseEvent } from "react";
import { useLocation } from "wouter";
import { isAuthenticated } from "@/lib/auth";
import { UserMenu } from "@/components/brand/UserMenu";
import droxBrandLogo from "@/pages/drox.png";

/* ── Shared /blog chrome: header + footer used by the list and the reader ── */

const NAV_LINK = "text-sm text-muted-foreground transition-colors hover:text-foreground";

export function BlogHeader({ active }: { active?: "blog" }) {
  const [, navigate] = useLocation();
  const go = (path: string) => (e: ReactMouseEvent) => {
    e.preventDefault();
    navigate(path);
  };
  return (
    <header className="sticky top-0 z-50 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="/" onClick={go("/")} className="flex items-center transition-opacity hover:opacity-85">
          <img src={droxBrandLogo} alt="Drox" className="h-11 w-11 translate-y-[9px] object-contain" />
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          <a href="/" onClick={go("/")} className={NAV_LINK}>
            الرئيسية
          </a>
          <a href="/pricing" onClick={go("/pricing")} className={NAV_LINK}>
            الأسعار
          </a>
          <a href="/docs" className={NAV_LINK}>
            Docs
          </a>
          <a href="/blog" onClick={go("/blog")} className={active === "blog" ? "text-sm font-semibold text-foreground" : NAV_LINK}>
            المدونة
          </a>
        </nav>

        <div>
          {isAuthenticated() ? (
            <UserMenu navigate={(p) => navigate(p)} />
          ) : (
            <a
              href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
            >
              ابدأ مجاناً
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

export function BlogFooter({ active }: { active?: "blog" }) {
  const [, navigate] = useLocation();
  const go = (path: string) => (e: ReactMouseEvent) => {
    e.preventDefault();
    navigate(path);
  };
  return (
    <footer>
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 pb-12 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <nav className="flex items-center gap-5">
          <a href="/" onClick={go("/")} className="hover:text-foreground">
            الرئيسية
          </a>
          <a href="/pricing" onClick={go("/pricing")} className="hover:text-foreground">
            الأسعار
          </a>
          <a href="/docs" className="hover:text-foreground">
            الدليل
          </a>
          <a href="/blog" onClick={go("/blog")} className={active === "blog" ? "text-foreground" : "hover:text-foreground"}>
            المدونة
          </a>
        </nav>
        <p>© ٢٠٢٦ Drox — جميع الحقوق محفوظة</p>
      </div>
    </footer>
  );
}
