import { formatDate, daysLeft } from "../constants";
interface Props {
  activatedSub: any;
  onBack: () => void;
  isAr: boolean;
  colors: any;
}
export function SuccessView({ activatedSub, onBack, isAr, colors }: Props) {
  return (
    <div className="space-y-4">
      {" "}
      <div
        className="p-6 rounded-xl border text-center"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {" "}
          <svg
            className="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>{" "}
        </div>{" "}
        <h2
          className="text-lg font-semibold mb-1"
          style={{ color: colors.text }}
        >
          {isAr ? "تم التفعيل!" : "Activated!"}
        </h2>{" "}
        <p className="text-sm mb-4" style={{ color: colors.sub }}>
          {isAr ? "سيرفرك الآن على خطة PRO" : "Server upgraded to PRO"}
        </p>{" "}
        <div className="h-px mb-4" style={{ background: colors.border }} />{" "}
        <div className="space-y-2 text-sm text-left">
          {" "}
          {[
            {
              label: isAr ? "السيرفر" : "Server",
              value: activatedSub.guildName,
            },
            { label: isAr ? "الكود" : "Code", value: activatedSub.code },
            {
              label: isAr ? "تاريخ التفعيل" : "Activated",
              value: formatDate(activatedSub.activatedAt, isAr),
            },
            {
              label: isAr ? "ينتهي" : "Expires",
              value: formatDate(activatedSub.expiresAt, isAr),
            },
          ].map((r) => (
            <div key={r.label} className="flex justify-between">
              {" "}
              <span style={{ color: colors.sub }}>{r.label}</span>{" "}
              <span style={{ color: colors.text }}>{r.value}</span>{" "}
            </div>
          ))}{" "}
        </div>{" "}
        <div className="mt-4">
          {" "}
          <div
            className="flex justify-between text-xs mb-1"
            style={{ color: colors.sub }}
          >
            {" "}
            <span>{isAr ? "متبقي" : "Left"}</span>{" "}
            <span>
              {daysLeft(activatedSub.expiresAt)} {isAr ? "يوم" : "days"}
            </span>{" "}
          </div>{" "}
          <div
            className="h-1 rounded-full"
            style={{ background: "var(--muted)" }}
          >
            {" "}
            <div
              className="h-full rounded-full"
              style={{ width: "100%", background: "var(--primary)" }}
            />{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <button
        onClick={onBack}
        className="w-full h-10 rounded-[10px] border text-xs"
        style={{ borderColor: colors.border, color: colors.sub }}
      >
        {" "}
        {isAr ? "رجوع" : "Back"}{" "}
      </button>{" "}
    </div>
  );
}
