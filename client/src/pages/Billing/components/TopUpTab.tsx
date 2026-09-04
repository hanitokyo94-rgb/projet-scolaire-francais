import { useState } from "react";
import { Zap, Sparkles, Check, Tag, X, Loader2 } from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useToast } from "@/hooks/use-toast";
import { useBillingApi } from "../hooks/useBillingApi";
import { PayPalTopUpCheckout } from "./PayPalTopUpCheckout";

export function TopUpTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const { toast } = useToast();
  const billingApi = useBillingApi(guildId);
  const { data: packages = [] } = billingApi.useTopupPackages();
  const { data: paypalConfig } = billingApi.usePaypalConfig();
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  // Discount code state
  const [discountInput, setDiscountInput] = useState("");
  const [validatingDiscount, setValidatingDiscount] = useState(false);
  const [discountError, setDiscountError] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    discountAmount: number;
    finalAmount: number;
  } | null>(null);

  const selectedPackage = packages.find((p: any) => p.id === selectedPkg);

  const handleApplyDiscount = async () => {
    if (!selectedPackage) return;
    const code = discountInput.trim();
    if (!code) return;
    setValidatingDiscount(true);
    setDiscountError("");

    try {
      const result = await billingApi.validateDiscountCode.mutateAsync({
        code,
        scope: "topup",
        amount: Number(selectedPackage.amountUsd),
      });

      if (result.valid) {
        setAppliedDiscount({
          code: result.code || code,
          discountAmount: result.discountAmount,
          finalAmount: result.finalAmount,
        });
        setDiscountError("");
      } else {
        const reason = result.reason;
        setDiscountError(
          reason === "expired"
            ? (isAr ? "كود الخصم منتهي الصلاحية" : "Discount code expired")
            : reason === "max_uses_reached"
            ? (isAr ? "تم استنفاد الحد الأقصى لاستخدام الكود" : "Maximum code uses reached")
            : reason === "already_used_by_user" || reason === "already_used_by_guild"
            ? (isAr ? "تم استخدام هذا الكود مسبقاً" : "Code already used")
            : reason === "scope_mismatch"
            ? (isAr ? "هذا الكود غير صالح لشحن الرصيد" : "Code not valid for top-up")
            : (isAr ? "كود الخصم غير صحيح" : "Invalid discount code")
        );
      }
    } catch {
      setDiscountError(isAr ? "تعذّر التحقق من كود الخصم" : "Failed to validate discount code");
    } finally {
      setValidatingDiscount(false);
    }
  };

  const handleRemoveDiscount = () => {
    setAppliedDiscount(null);
    setDiscountInput("");
    setDiscountError("");
  };

  const handleCapture = async (capturedOrderId: string) => {
    if (!selectedPkg) return;
    try {
      const result = await billingApi.captureTopup.mutateAsync({
        orderId: capturedOrderId,
        packageId: selectedPkg,
        discountCode: appliedDiscount?.code,
      });
      toast({
        title: isAr ? "تم الشحن بنجاح" : "Top-Up successful",
        description: isAr
          ? `تمت إضافة $${result.credited} إلى رصيدك`
          : `$${result.credited} added to your balance`,
      });
      setSelectedPkg(null);
      setOrderId(null);
      handleRemoveDiscount();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "فشل الشحن" : "Top-Up failed",
        description: err.message || (isAr ? "حدث خطأ" : "An error occurred"),
      });
    }
  };
  if (!paypalConfig?.clientId) {
    return (
      <div className="text-center py-16" style={{ color: colors.sub }}>
        {" "}
        <p>
          {isAr ? "PayPal غير متاح حالياً" : "PayPal is not available"}
        </p>{" "}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {" "}
      <div className={isAr ? "text-right" : "text-left"}>
        {" "}
        <h3 className="text-lg font-bold" style={{ color: colors.text }}>
          {" "}
          {t("topup_credits")}{" "}
        </h3>{" "}
        <p className="text-sm mt-1" style={{ color: colors.sub }}>
          {" "}
          {t("purchase_ai_credits_with")}{" "}
        </p>{" "}
      </div>{" "}
      {/* Packages Grid */}{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {" "}
        {packages.map((pkg: any) => {
          const isSelected = selectedPkg === pkg.id;
          const totalCredit = Number(pkg.amountUsd) + Number(pkg.bonusUsd || 0);
          const hasBonus = Number(pkg.bonusUsd || 0) > 0;
          return (
            <button
              key={pkg.id}
              onClick={() => setSelectedPkg(pkg.id)}
              className={`relative p-6 rounded-2xl text-left transition-all ${isSelected ? "ring-2 ring-[#ffffff]" : ""}`}
              style={{
                background: colors.card,
                border: `2px solid ${isSelected ? "#ffffff" : colors.border}`,
              }}
            >
              {" "}
              {hasBonus && (
                <div
                  className="absolute top-3 right-3 px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1"
                  style={{
                    background: "rgba(0,107,255,0.12)",
                    color: "#ffffff",
                  }}
                >
                  {" "}
                  <Sparkles className="w-3 h-3" />{" "}
                  {isAr ? "مكافأة" : "BONUS"}{" "}
                </div>
              )}{" "}
              <div className="flex items-baseline gap-1 mb-2">
                {" "}
                <span
                  className="text-3xl font-bold"
                  style={{ color: colors.text }}
                >
                  {" "}
                  ${pkg.amountUsd}{" "}
                </span>{" "}
                <span className="text-sm" style={{ color: colors.sub }}>
                  {" "}
                  USD{" "}
                </span>{" "}
              </div>{" "}
              {hasBonus && (
                <p className="text-xs mb-3" style={{ color: "#ffffff" }}>
                  {" "}
                  {isAr
                    ? `+ $${pkg.bonusUsd} مكافأة`
                    : `+ $${pkg.bonusUsd} bonus`}{" "}
                </p>
              )}{" "}
              <div
                className="flex items-center gap-2 text-sm font-medium"
                style={{ color: colors.text }}
              >
                {" "}
                <Zap className="w-4 h-4" style={{ color: "#ffffff" }} />{" "}
                <span>
                  {" "}
                  {isAr ? `${totalCredit} رصيد` : `${totalCredit} credits`}{" "}
                </span>{" "}
              </div>{" "}
              {pkg.label && (
                <p className="text-xs mt-2" style={{ color: colors.sub }}>
                  {" "}
                  {pkg.label}{" "}
                </p>
              )}{" "}
              {isSelected && (
                <div
                  className="absolute top-3 left-3 w-6 h-6 rounded-full flex items-center justify-center"
                  style={{ background: "#ffffff" }}
                >
                  {" "}
                  <Check className="w-4 h-4 text-white" />{" "}
                </div>
              )}{" "}
            </button>
          );
        })}{" "}
      </div>{" "}
      {/* PayPal Checkout */}{" "}
      {selectedPackage && (
        <div
          className="p-6 rounded-2xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="mb-4">
            <p className="text-sm font-medium" style={{ color: colors.text }}>
              {isAr ? "تأكيد الشراء" : "Confirm Purchase"}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className="text-2xl font-bold"
                style={{ color: colors.text }}
              >
                ${appliedDiscount ? appliedDiscount.finalAmount.toFixed(2) : selectedPackage.amountUsd}
              </span>
              {appliedDiscount && (
                <span className="text-xs line-through" style={{ color: colors.sub }}>
                  ${selectedPackage.amountUsd}
                </span>
              )}
              {Number(selectedPackage.bonusUsd || 0) > 0 && (
                <span className="text-sm text-emerald-400">
                  (+${selectedPackage.bonusUsd} {isAr ? "مكافأة" : "bonus"})
                </span>
              )}
            </div>
          </div>

          {/* Discount code section */}
          <div className="mb-4 p-3 rounded-xl border border-white/10 bg-white/[0.02] space-y-2">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-medium" style={{ color: colors.text }}>
                {isAr ? "هل لديك كود خصم؟" : "Have a discount code?"}
              </span>
            </div>

            {appliedDiscount ? (
              <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="font-bold text-emerald-400">{appliedDiscount.code}</span>
                  <span className="text-emerald-300">
                    {isAr
                      ? `(خصم $${appliedDiscount.discountAmount.toFixed(2)})`
                      : `(-$${appliedDiscount.discountAmount.toFixed(2)} off)`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveDiscount}
                  className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                  title={isAr ? "إزالة الكود" : "Remove code"}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={discountInput}
                  onChange={(e) => {
                    setDiscountInput(e.target.value.toUpperCase());
                    setDiscountError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyDiscount();
                    }
                  }}
                  placeholder={isAr ? "كود الخصم (مثلاً SAVE10)" : "Promo code (e.g. SAVE10)"}
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-white/10 bg-black/20 text-white placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-amber-400"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  disabled={validatingDiscount || !discountInput.trim()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 transition-all flex items-center gap-1 shrink-0"
                >
                  {validatingDiscount ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : isAr ? (
                    "تطبيق"
                  ) : (
                    "Apply"
                  )}
                </button>
              </div>
            )}

            {discountError && (
              <p className="text-[11px] text-destructive">{discountError}</p>
            )}
          </div>

          <PayPalTopUpCheckout
            amount={String(appliedDiscount ? appliedDiscount.finalAmount : selectedPackage.amountUsd)}
            packageId={selectedPkg}
            guildId={guildId!}
            clientId={paypalConfig.clientId}
            discountCode={appliedDiscount?.code}
            onApprove={(orderId) => handleCapture(orderId)}
            onError={(err) => {
              toast({
                variant: "destructive",
                title: isAr ? "خطأ في الدفع" : "Payment error",
                description: String(err),
              });
            }}
          />
        </div>
      )}{" "}
    </div>
  );
}
