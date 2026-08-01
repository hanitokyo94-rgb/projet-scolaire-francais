import { Input } from "@/components/ui/input";
import { PayPalCheckout } from "./PayPalCheckout";
interface Props {
  selectedPlan: any;
  selectedGuild: any;
  appliedDiscount: any;
  isAr: boolean;
  colors: any;
  yearly: boolean;
  discountCode: string;
  setDiscountCode: (d: string) => void;
  setDiscountError: (e: string) => void;
  handleValidateDiscount: () => void;
  discountError: string;
  discountValidating: boolean;
  setAppliedDiscount: (a: any) => void;
  selectedGuildId: string;
  code: string;
  setCode: (c: string) => void;
  setCodeError: (e: string) => void;
  handleRedeem: () => void;
  codeLoading: boolean;
  codeError: string;
  setStep: (s: any) => void;
  setActivatedSub: (s: any) => void;
}
export function PaymentView({
  selectedPlan,
  selectedGuild,
  appliedDiscount,
  isAr,
  colors,
  yearly,
  discountCode,
  setDiscountCode,
  setDiscountError,
  handleValidateDiscount,
  discountError,
  discountValidating,
  setAppliedDiscount,
  selectedGuildId,
  code,
  setCode,
  setCodeError,
  handleRedeem,
  codeLoading,
  codeError,
  setStep,
  setActivatedSub,
}: Props) {
  return (
    <div className="space-y-3">
      {" "}
      {/* Order summary */}{" "}
      <div
        className="p-5 rounded-2xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <div className="flex items-center gap-3 mb-4">
          {" "}
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            {" "}
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
              <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
              <path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z" />
            </svg>{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="text-sm font-semibold" style={{ color: colors.text }}>
              {selectedPlan?.name}
            </p>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {selectedGuild?.name}
            </p>{" "}
          </div>{" "}
          <div className="ms-auto text-right">
            {" "}
            {appliedDiscount ? (
              <div>
                {" "}
                <p
                  className="text-xs line-through"
                  style={{ color: colors.sub }}
                >
                  ${selectedPlan?.price}
                </p>{" "}
                <p className="text-lg font-bold" style={{ color: "#22c55e" }}>
                  ${appliedDiscount.finalAmount}
                </p>{" "}
                <p className="text-[9px]" style={{ color: "#22c55e" }}>
                  {" "}
                  {isAr
                    ? `خصم ${appliedDiscount.discountAmount}$`
                    : `$${appliedDiscount.discountAmount} off`}{" "}
                </p>{" "}
              </div>
            ) : (
              <>
                {" "}
                <p className="text-lg font-bold" style={{ color: colors.text }}>
                  ${selectedPlan?.price}
                </p>{" "}
                <p className="text-[10px]" style={{ color: colors.sub }}>
                  {yearly ? (isAr ? "سنوي" : "/yr") : isAr ? "شهري" : "/mo"}
                </p>{" "}
              </>
            )}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* Discount Code Input */}{" "}
      <div
        className="p-5 rounded-2xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <div className="flex items-center gap-2 mb-1">
          {" "}
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
          >
            <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
            <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
            <path d="M18 12a2 2 0 0 0 0 4h4v-4h-4z" />
          </svg>{" "}
          <p className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "كود الخصم" : "Discount Code"}
          </p>{" "}
          {appliedDiscount && (
            <span
              className="text-[10px] px-2 py-0.5 rounded-full font-bold"
              style={{ background: "rgba(34,197,94,0.12)", color: "#22c55e" }}
            >
              {" "}
              {isAr ? "مُطبّق" : "APPLIED"}{" "}
            </span>
          )}{" "}
        </div>{" "}
        <p className="text-xs mb-3" style={{ color: colors.sub }}>
          {" "}
          {isAr
            ? "أدخل كود الخصم للحصول على سعر مخفض (اختياري)"
            : "Enter a discount code to get a reduced price (optional)"}{" "}
        </p>{" "}
        <div className="flex gap-2">
          {" "}
          <Input
            value={discountCode}
            onChange={(e) => {
              setDiscountCode(e.target.value.toUpperCase());
              setDiscountError("");
            }}
            onKeyDown={(e) =>
              e.key === "Enter" &&
              discountCode.trim() &&
              handleValidateDiscount()
            }
            placeholder={isAr ? "مثال: SAVE20" : "e.g. SAVE20"}
            disabled={Boolean(appliedDiscount)}
            className="flex-1 h-10 rounded-xl text-sm font-mono uppercase"
            style={{
              borderColor: discountError ? "var(--destructive)" : colors.border,
              background: appliedDiscount ? colors.bg : colors.card,
            }}
          />{" "}
          {appliedDiscount ? (
            <button
              onClick={() => {
                setAppliedDiscount(null);
                setDiscountCode("");
              }}
              className="px-4 h-10 rounded-xl text-xs font-medium border"
              style={{ borderColor: colors.border, color: colors.sub }}
            >
              {" "}
              {isAr ? "إزالة" : "Remove"}{" "}
            </button>
          ) : (
            <button
              onClick={handleValidateDiscount}
              disabled={discountValidating || !discountCode.trim()}
              className="px-4 h-10 rounded-xl text-xs font-semibold transition-all disabled:opacity-40"
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              {" "}
              {discountValidating
                ? isAr
                  ? "..."
                  : "..."
                : isAr
                  ? "تطبيق"
                  : "Apply"}{" "}
            </button>
          )}{" "}
        </div>{" "}
        {discountError && (
          <div className="flex items-center gap-1.5 mt-2">
            {" "}
            <svg
              className="w-3.5 h-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--destructive)"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>{" "}
            <p className="text-xs" style={{ color: "var(--destructive)" }}>
              {discountError}
            </p>{" "}
          </div>
        )}{" "}
      </div>{" "}
      {/* PayPal — primary payment method with auto-renewal */}{" "}
      <div
        className="p-5 rounded-2xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <div className="flex items-center gap-2 mb-1">
          {" "}
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
          >
            <path d="M6 9V7a4 4 0 0 1 4-4h4a4 4 0 0 1 0 8h-3l-1 6H6l1-4" />
            <path d="M5 13l-1 6" />
          </svg>{" "}
          <p className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "الدفع عبر PayPal" : "Pay with PayPal"}
          </p>{" "}
        </div>{" "}
        <p className="text-xs mb-4" style={{ color: colors.sub }}>
          {" "}
          {isAr
            ? "اشترك بأمان ويتجدد تلقائياً كل فترة. يمكنك الإلغاء في أي وقت."
            : "Subscribe securely — renews automatically each cycle. Cancel anytime."}{" "}
        </p>{" "}
        {selectedGuildId && selectedPlan && (
          <PayPalCheckout
            plan={selectedPlan.code}
            yearly={yearly}
            guildId={selectedGuildId}
            guildName={selectedGuild?.name || selectedGuildId}
            isAr={isAr}
            onSuccess={(sub: any) => {
              setActivatedSub(sub);
              setStep("success");
            }}
          />
        )}{" "}
      </div>{" "}
      {/* Divider */}{" "}
      <div className="flex items-center gap-3 py-1">
        {" "}
        <div
          className="flex-1 h-px"
          style={{ background: colors.border }}
        />{" "}
        <span className="text-[11px]" style={{ color: colors.sub }}>
          {isAr ? "أو استخدم كوداً" : "or use a code"}
        </span>{" "}
        <div
          className="flex-1 h-px"
          style={{ background: colors.border }}
        />{" "}
      </div>{" "}
      {/* Subscription code entry */}{" "}
      <div
        className="p-5 rounded-2xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        {" "}
        <div className="flex items-center gap-2 mb-1">
          {" "}
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>{" "}
          <p className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "كود الاشتراك" : "Subscription Code"}
          </p>{" "}
        </div>{" "}
        <p className="text-xs mb-4" style={{ color: colors.sub }}>
          {isAr
            ? "أدخل كود التفعيل الذي حصلت عليه لتفعيل اشتراكك فوراً."
            : "Enter your activation code to unlock your subscription instantly."}
        </p>{" "}
        <Input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setCodeError("");
          }}
          onKeyDown={(e) => e.key === "Enter" && code.trim() && handleRedeem()}
          placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
          className="h-12 rounded-xl text-center text-base font-mono tracking-[0.2em] uppercase"
          style={{
            borderColor: codeError ? "var(--destructive)" : colors.border,
            background: colors.bg,
          }}
        />{" "}
        {codeError && (
          <div className="flex items-center gap-1.5 mt-2">
            {" "}
            <svg
              className="w-3.5 h-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--destructive)"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>{" "}
            <p className="text-xs" style={{ color: "var(--destructive)" }}>
              {codeError}
            </p>{" "}
          </div>
        )}{" "}
        <button
          onClick={handleRedeem}
          disabled={codeLoading || !code.trim()}
          className="w-full mt-4 h-12 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 active:scale-[0.99]"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {" "}
          {codeLoading
            ? isAr
              ? "...جاري التفعيل"
              : "Activating..."
            : isAr
              ? "تفعيل الكود"
              : "Activate Code"}{" "}
        </button>{" "}
      </div>{" "}
    </div>
  );
}
