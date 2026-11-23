import { IconLogout } from "./icons";
interface SidebarFooterProps {
  lang: string;
  theme: any;
  handleLogout: () => void;
}
export function SidebarFooter({
  lang,
  theme,
  handleLogout,
}: SidebarFooterProps) {
  return (
    <div
      className="flex-shrink-0 px-2 pb-4 pt-2 transition-colors duration-300"
      style={{ borderTop: `1px solid ${theme.border}` }}
    >
      {" "}
      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 px-3 py-[9px] rounded-[10px] transition-all duration-200"
        style={{ color: theme.logoutText }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.background = theme.logoutHover)
        }
        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      >
        {" "}
        <span
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: theme.logoutHover }}
        >
          {" "}
          <IconLogout />{" "}
        </span>{" "}
        <span className="text-[13px] font-semibold">
          {" "}
          {lang === "ar" ? "تسجيل الخروج" : "Sign out"}{" "}
        </span>{" "}
      </button>{" "}
    </div>
  );
}
