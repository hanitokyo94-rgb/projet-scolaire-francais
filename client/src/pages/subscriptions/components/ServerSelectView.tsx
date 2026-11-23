import { ServerSelect } from "./ServerSelect";
import { formatDate, daysLeft } from "../constants";
interface Props {
  guilds: any[];
  selectedGuildId: string;
  setSelectedGuildId: (id: string) => void;
  setCheckError: (e: string) => void;
  setExistingSub: (s: any) => void;
  setOpen: (o: boolean) => void;
  open: boolean;
  isAr: boolean;
  colors: any;
  freeTrial: any;
  existingSub: any;
  checkError: string;
  checking: boolean;
  handleCheckServer: () => void;
  handleActivateTrial: () => void;
  trialLoading: boolean;
  trialError: string;
}
export function ServerSelectView({
  guilds,
  selectedGuildId,
  setSelectedGuildId,
  setCheckError,
  setExistingSub,
  setOpen,
  open,
  isAr,
  colors,
  freeTrial,
  existingSub,
  checkError,
  checking,
  handleCheckServer,
  handleActivateTrial,
  trialLoading,
  trialError,
}: Props) {
  return (
    <div className="space-y-4">
      {" "}
      <div
        className="p-5 rounded-xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <p className="text-sm font-medium mb-1" style={{ color: colors.text }}>
          {isAr ? "السيرفر" : "Server"}
        </p>{" "}
        <p className="text-xs mb-4" style={{ color: colors.sub }}>
          {isAr
            ? "اختر السيرفر اللي تبي تفعّل عليه"
            : "Choose the server to activate"}
        </p>{" "}
        <ServerSelect
          guilds={guilds}
          selectedGuildId={selectedGuildId}
          onChange={(id) => {
            setSelectedGuildId(id);
            setCheckError("");
            setExistingSub(null);
            setOpen(false);
          }}
          open={open}
          onToggle={setOpen}
          isAr={isAr}
        />{" "}
        {freeTrial && !existingSub && (
          <div
            className="mt-3 p-3 rounded-lg text-xs"
            style={{
              background: "rgba(234,179,8,0.08)",
              border: "1px solid rgba(234,179,8,0.2)",
              color: "#A68B00",
            }}
          >
            {" "}
            {isAr
              ? `⚠️ استخدمت فترة مجانية سابقاً: ${freeTrial.code}`
              : `⚠️ Used free trial: ${freeTrial.code}`}{" "}
          </div>
        )}{" "}
        {checkError && (
          <div className="mt-3 space-y-3">
            {" "}
            <p className="text-xs" style={{ color: "var(--destructive)" }}>
              {checkError}
            </p>{" "}
            {existingSub && (
              <div
                className="p-3 rounded-lg border"
                style={{ background: colors.bg, borderColor: colors.border }}
              >
                {" "}
                {[
                  {
                    label: isAr ? "الخطة" : "Plan",
                    value:
                      existingSub.plan === "monthly"
                        ? isAr
                          ? "شهري"
                          : "Monthly"
                        : existingSub.plan === "3days"
                          ? isAr
                            ? "تجريبي"
                            : "Trial"
                          : isAr
                            ? "سنوي"
                            : "Yearly",
                  },
                  {
                    label: isAr ? "ينتهي" : "Expires",
                    value: formatDate(existingSub.expiresAt, isAr),
                  },
                  {
                    label: isAr ? "متبقي" : "Left",
                    value: `${daysLeft(existingSub.expiresAt)} ${isAr ? "يوم" : "days"}`,
                  },
                ].map((r) => (
                  <div
                    key={r.label}
                    className="flex justify-between text-xs py-1"
                  >
                    {" "}
                    <span style={{ color: colors.sub }}>{r.label}</span>{" "}
                    <span style={{ color: colors.text }}>{r.value}</span>{" "}
                  </div>
                ))}{" "}
              </div>
            )}{" "}
          </div>
        )}{" "}
        <button
          onClick={handleCheckServer}
          disabled={!selectedGuildId || checking}
          className="w-full mt-4 h-11 rounded-[10px] text-sm font-medium transition-all disabled:opacity-40"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {" "}
          {checking
            ? isAr
              ? "...جاري"
              : "Checking..."
            : isAr
              ? "متابعة"
              : "Continue"}{" "}
        </button>{" "}
        {selectedGuildId && !existingSub && !freeTrial && (
          <div className="mt-3">
            {" "}
            <button
              onClick={handleActivateTrial}
              disabled={trialLoading}
              className="w-full h-11 rounded-[10px] text-sm font-medium transition-all disabled:opacity-40"
              style={{
                background: "transparent",
                color: "var(--primary)",
                border: "1px dashed var(--primary)",
              }}
            >
              {" "}
              {trialLoading
                ? isAr
                  ? "...جاري التفعيل"
                  : "Activating..."
                : isAr
                  ? "🎁 فعّل تجربة PRO مجاناً 3 أيام"
                  : "🎁 Activate 3-day PRO free trial"}{" "}
            </button>{" "}
            {trialError && (
              <p
                className="text-xs mt-2 text-center"
                style={{ color: "var(--destructive)" }}
              >
                {trialError}
              </p>
            )}{" "}
          </div>
        )}{" "}
      </div>{" "}
    </div>
  );
}
