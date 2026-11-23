import { Input } from "@/components/ui/input";
interface Props {
  code: string;
  setCode: (c: string) => void;
  setCodeError: (e: string) => void;
  handleRedeem: () => void;
  codeLoading: boolean;
  codeError: string;
  isAr: boolean;
  colors: any;
}
export function RedeemView({
  code,
  setCode,
  setCodeError,
  handleRedeem,
  codeLoading,
  codeError,
  isAr,
  colors,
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
          {isAr ? "كود الاشتراك" : "Subscription Code"}
        </p>{" "}
        <p className="text-xs mb-4" style={{ color: colors.sub }}>
          {isAr ? "أدخل الكود اللي حصلت عليه" : "Enter the code you received"}
        </p>{" "}
        <Input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setCodeError("");
          }}
          onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
          placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
          className="h-12 rounded-xl text-sm font-mono tracking-widest"
          style={{ borderColor: colors.border, background: colors.bg }}
        />{" "}
        {codeError && (
          <p className="text-xs mt-2" style={{ color: "var(--destructive)" }}>
            {codeError}
          </p>
        )}{" "}
        <button
          onClick={handleRedeem}
          disabled={codeLoading || !code.trim()}
          className="w-full mt-4 h-11 rounded-[10px] text-sm font-medium disabled:opacity-40"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {" "}
          {codeLoading
            ? isAr
              ? "...جاري"
              : "Activating..."
            : isAr
              ? "تفعيل"
              : "Activate"}{" "}
        </button>{" "}
      </div>{" "}
    </div>
  );
}
