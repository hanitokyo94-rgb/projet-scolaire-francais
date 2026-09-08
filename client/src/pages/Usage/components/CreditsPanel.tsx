import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useToast } from "@/hooks/use-toast";
import { useBillingApi } from "@/hooks/useBillingApi";
import { Plus, Check, ArrowUpRight, ArrowDownRight, Loader2 } from "lucide-react";
import { Gift, RefreshCw, Sparkles, Tag } from "@/components/ui/glass-icons";
import { PayPalTopUpCheckout } from "@/components/billing/PayPalTopUpCheckout";

type ModalView = "menu" | "topup" | "redeem" | "history";

export function CreditsPanel() {
  const { guildId } = useParams<{ guildId: string }>();
  const { isDark, colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const { toast } = useToast();
  const billingApi = useBillingApi(guildId);
  const { data: balance } = billingApi.useBalance();
  const { data: activityData } = billingApi.useActivity(50);
  const { data: packages = [] } = billingApi.useTopupPackages();
  const { data: paypalConfig } = billingApi.usePaypalConfig();
  const { data: historyData } = billingApi.useCreditHistory(50);

  const [modalOpen, setModalOpen] = useState(false);
  const [view, setView] = useState<ModalView>("menu");

  // Top-up state
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [discountInput, setDiscountInput] = useState("");
  const [validatingDiscount, setValidatingDiscount] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    discountAmount: number;
    finalAmount: number;
  } | null>(null);
  const [discountError, setDiscountError] = useState("");

  // Redeem state
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const selectedPackage = packages.find((p: any) => p.id === selectedPkg);
  const transactions: any[] = activityData?.activity || [];
  const recentTxns: any[] = (historyData?.transactions || []).slice(0, 10);

  const closeModal = () => {
    setModalOpen(false);
    setTimeout(() => {
      setView("menu");
      setSelectedPkg(null);
      setDiscountInput("");
      setAppliedDiscount(null);
      setDiscountError("");
      setCode("");
    }, 200);
  };

  const handleTopUp = () => {
    setView("topup");
    setModalOpen(true);
  };

  const handleApplyDiscount = async () => {
    if (!selectedPackage) return;
    const c = discountInput.trim();
    if (!c) return;
    setValidatingDiscount(true);
    setDiscountError("");
    try {
      const result = await billingApi.validateDiscountCode.mutateAsync({
        code: c,
        scope: "topup",
        amount: Number(selectedPackage.amountUsd),
      });
      if (result.valid) {
        setAppliedDiscount({
          code: result.code || c,
          discountAmount: result.discountAmount,
          finalAmount: result.finalAmount,
        });
      } else {
        const reason = result.reason;
        setDiscountError(
          reason === "expired"
            ? _("كود الخصم منتهي", "Discount code expired")
            : reason === "max_uses_reached"
            ? _("تم استنفاد الكود", "Maximum code uses reached")
            : reason === "already_used_by_user" || reason === "already_used_by_guild"
            ? _("تم استخدام هذا الكود", "Code already used")
            : reason === "scope_mismatch"
            ? _("الكود غير صالح للشحن", "Code not valid for top-up")
            : _("كود الخصم غير صحيح", "Invalid discount code")
        );
      }
    } catch {
      setDiscountError(_("تعذّر التحقق من الكود", "Failed to validate code"));
    } finally {
      setValidatingDiscount(false);
    }
  };

  const handleCapture = async (orderId: string) => {
    if (!selectedPkg || !guildId) return;
    try {
      const result = await billingApi.captureTopup.mutateAsync({
        orderId,
        packageId: selectedPkg,
        discountCode: appliedDiscount?.code,
      });
      toast({
        title: _("تم الشحن بنجاح", "Top-Up successful"),
        description: isAr
          ? `تمت إضافة $${result.credited} إلى رصيدك`
          : `$${result.credited} added to your balance`,
      });
      setTimeout(() => closeModal(), 900);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: _("فشل الشحن", "Top-Up failed"),
        description: err.message || _("حدث خطأ", "An error occurred"),
      });
    }
  };

  const handleRedeem = async () => {
    if (!code.trim()) {
      toast({
        variant: "destructive",
        title: _("كود مطلوب", "Code required"),
        description: _("يرجى إدخال كود الرصيد", "Please enter a credit code"),
      });
      return;
    }
    setRedeeming(true);
    try {
      const result = await billingApi.redeemCreditCode.mutateAsync(code.trim().toUpperCase());
      toast({
        title: _("تم استبدال الكود", "Code redeemed"),
        description: `$${result.credited} ${_("أضيفت لرصيدك", "added to your balance")}`,
      });
      setCode("");
      closeModal();
    } catch (err: any) {
      const reason = err.response?.data?.reason || "unknown";
      const errorMap: Record<string, [string, string]> = {
        not_found: ["الكود غير موجود", "Code not found"],
        invalid_type: ["نوع الكود خاطئ", "Invalid code type"],
        expired: ["الكود منتهي", "Code expired"],
        not_started: ["الكود لم يبدأ بعد", "Code not started yet"],
        max_uses_reached: ["تم استنفاد الكود", "Code max uses reached"],
        invalid_amount: ["قيمة الكود خاطئة", "Invalid credit amount"],
        plan_not_allowed: ["الكود غير متاح لخطتك", "Code not allowed for your plan"],
        already_used_by_user: ["استخدمت هذا الكود مسبقاً", "You already used this code"],
        already_used_by_guild: ["السيرفر استخدم هذا الكود", "Server already used this code"],
      };
      const [ar, en] = errorMap[reason] || ["فشل استبدال الكود", "Failed to redeem code"];
      toast({
        variant: "destructive",
        title: _("خطأ", "Error"),
        description: isAr ? ar : en,
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Balance card with action icons */}
        <div
          className={`flex flex-wrap items-center gap-3 ${isAr ? "flex-row-reverse" : "flex-row"}`}
        >
          <div className={`flex-1 min-w-[150px] ${isAr ? "text-right" : "text-left"}`}>
            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: colors.sub }}>
              {_("رصيدك الحالي", "Current balance")}
            </p>
            <p
              className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums mt-0.5"
              style={{ color: colors.text }}
              data-testid="credits-balance"
            >
              ${balance?.balance?.toFixed(2) ?? "0.00"}
              <span
                className="text-sm font-normal ms-2"
                style={{ color: colors.sub }}
              >
                {balance?.currency || "USD"}
              </span>
            </p>
          </div>
          <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
            <button
              type="button"
              onClick={() => { setView("topup"); setModalOpen(true); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90"
              style={{ background: "#f97316" }}
              data-testid="button-topup"
            >
              <Plus className="w-3.5 h-3.5" />
              {_("شحن رصيد", "Top Up")}
            </button>
            <button
              type="button"
              onClick={() => { setView("redeem"); setModalOpen(true); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90"
              style={{
                background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                color: colors.text,
                border: `1px solid ${colors.border}`,
              }}
              data-testid="button-redeem"
            >
              <Gift className="w-3.5 h-3.5" />
              {_("كود هدية", "Redeem Code")}
            </button>
          </div>
        </div>
      </div>

      {/* iOS-style glass modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(20px)" }}
          onClick={closeModal}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col rounded-t-[28px] sm:rounded-[28px] animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300"
            style={{
              background: isDark
                ? "rgba(28, 28, 32, 0.72)"
                : "rgba(255, 255, 255, 0.72)",
              backdropFilter: "blur(40px) saturate(180%)",
              WebkitBackdropFilter: "blur(40px) saturate(180%)",
              border: `0.5px solid ${
                isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"
              }`,
              boxShadow: isDark
                ? "0 32px 80px -16px rgba(0,0,0,0.7), 0 0 0 0.5px rgba(255,255,255,0.05) inset"
                : "0 32px 80px -16px rgba(0,0,0,0.18), 0 0 0 0.5px rgba(255,255,255,0.7) inset",
              color: colors.text,
            }}
            onClick={(e) => e.stopPropagation()}
            dir={isAr ? "rtl" : "ltr"}
          >
            {/* iOS handle bar */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div
                className="w-9 h-1 rounded-full"
                style={{ background: isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.18)" }}
              />
            </div>

            {/* Header */}
            <div
              className={`flex items-center gap-2 px-5 pt-3 pb-3 ${isAr ? "flex-row-reverse" : "flex-row"}`}
            >
              {view !== "menu" && (
                <button
                  type="button"
                  onClick={() => setView("menu")}
                  className="text-[15px] font-normal"
                  style={{ color: colors.sub }}
                  aria-label="Back"
                >
                  {isAr ? "→" : "←"}
                </button>
              )}
              <div className="flex-1 min-w-0 text-center">
                <h2 className="text-[15px] font-semibold tracking-tight truncate">
                  {view === "menu" && _("الرصيد والدفع", "Credits & Billing")}
                  {view === "topup" && _("شحن الرصيد", "Top Up")}
                  {view === "redeem" && _("استبدال كود", "Redeem Code")}
                  {view === "history" && _("سجل الحركات", "History")}
                </h2>
              </div>
              {view === "menu" ? (
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-full px-2.5 py-0.5 text-[13px] font-normal"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)",
                    color: colors.text,
                  }}
                  aria-label="Close"
                  data-testid="modal-close"
                >
                  {_("إغلاق", "Done")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-[15px] font-normal"
                  style={{ color: colors.sub }}
                  aria-label="Close"
                >
                  ✕
                </button>
              )}
            </div>

            <div
              className="h-px mx-5"
              style={{
                background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)",
              }}
            />

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {view === "menu" && (
                <div className="space-y-1.5">
                  <MenuItem
                    icon={<Plus className="w-[18px] h-[18px]" />}
                    title={_("شحن رصيد", "Top Up Credits")}
                    sub={_("عبر PayPal", "Via PayPal")}
                    onClick={() => setView("topup")}
                  />
                  <MenuItem
                    icon={<Gift className="w-[18px] h-[18px]" />}
                    title={_("استبدال كود هدية", "Redeem Gift Code")}
                    sub={_("فعّل كود رصيد أو اشتراك", "Activate a credit or subscription code")}
                    onClick={() => setView("redeem")}
                  />
                  <MenuItem
                    icon={<RefreshCw className="w-[18px] h-[18px]" />}
                    title={_("سجل الحركات", "Transaction History")}
                    sub={_("كل الإضافات والخصومات", "All additions and deductions")}
                    onClick={() => setView("history")}
                  />
                  <p
                    className="text-[11px] text-center pt-3 px-4 leading-relaxed"
                    style={{ color: colors.sub, opacity: 0.8 }}
                  >
                    {_("لإدارة الاشتراك والتجديد التلقائي ونقل البيانات توجه إلى الإعدادات ← Billing.",
                       "To manage subscription, auto-renewal and data transfer, open Settings → Billing.")}
                  </p>
                </div>
              )}

              {view === "topup" && (
                <div className="space-y-3">
                  <p className="text-[12px] px-2" style={{ color: colors.sub }}>
                    {_("اختر باقة", "Choose a package")}
                  </p>
                  {packages.length === 0 ? (
                    <p className="text-sm text-center py-8" style={{ color: colors.sub }}>
                      {_("لا توجد باقات متاحة", "No packages available")}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {packages.map((pkg: any) => {
                        const isSel = selectedPkg === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setSelectedPkg(pkg.id)}
                            className="rounded-2xl p-3.5 text-left transition-all active:scale-[0.97]"
                            style={{
                              background: isSel
                                ? isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)"
                                : isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.6)",
                              border: `0.5px solid ${
                                isSel
                                  ? isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.20)"
                                  : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"
                              }`,
                            }}
                          >
                            <p className="text-lg font-semibold tabular-nums" style={{ color: colors.text }}>
                              ${pkg.amountUsd}
                            </p>
                            <p className="text-[11px]" style={{ color: colors.sub }}>
                              {pkg.credits ? `${pkg.credits} ${_("رصيد", "credits")}` : pkg.label}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedPackage && (
                    <div className="space-y-2.5">
                      {/* Order summary */}
                      <div
                        className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                        style={{
                          background: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.6)",
                          border: `0.5px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"}`,
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium" style={{ color: colors.text }}>
                            {_("تأكيد الشراء", "Confirm purchase")}
                          </p>
                          <p className="text-[11px] mt-0.5 truncate" style={{ color: colors.sub }}>
                            {isAr
                              ? `${Number(selectedPackage.amountUsd) + Number(selectedPackage.bonusUsd || 0)} رصيد`
                              : `${Number(selectedPackage.amountUsd) + Number(selectedPackage.bonusUsd || 0)} credits`}
                            {Number(selectedPackage.bonusUsd || 0) > 0 &&
                              (isAr
                                ? ` (+$${selectedPackage.bonusUsd} مكافأة)`
                                : ` (+$${selectedPackage.bonusUsd} bonus)`)}
                          </p>
                        </div>
                        <div className={`shrink-0 ${isAr ? "text-left" : "text-right"}`}>
                          <p className="text-xl font-bold tabular-nums leading-none" style={{ color: colors.text }}>
                            ${appliedDiscount ? appliedDiscount.finalAmount.toFixed(2) : selectedPackage.amountUsd}
                          </p>
                          {appliedDiscount && (
                            <p className="text-[11px] line-through mt-1" style={{ color: colors.sub }}>
                              ${selectedPackage.amountUsd}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Discount code */}
                      <div
                        className="rounded-2xl px-3.5 py-2.5"
                        style={{
                          background: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.6)",
                          border: `0.5px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}`,
                        }}
                      >
                        <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
                          <Tag className="w-3.5 h-3.5 shrink-0" style={{ color: colors.sub }} />
                          <input
                            type="text"
                            value={discountInput}
                            onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
                            placeholder={_("كود خصم", "Discount code")}
                            className="flex-1 bg-transparent outline-none text-[13px] font-mono"
                            style={{ color: colors.text }}
                            data-testid="input-discount"
                          />
                          {appliedDiscount ? (
                            <button
                              type="button"
                              onClick={() => { setAppliedDiscount(null); setDiscountInput(""); }}
                              className="text-[12px] font-normal"
                              style={{ color: colors.sub }}
                            >
                              {_("إزالة", "Remove")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleApplyDiscount}
                              disabled={!discountInput.trim() || validatingDiscount}
                              className="text-[13px] font-normal disabled:opacity-40"
                              style={{ color: colors.text }}
                              data-testid="button-apply-discount"
                            >
                              {validatingDiscount ? "..." : _("تطبيق", "Apply")}
                            </button>
                          )}
                        </div>
                        {discountError && (
                          <p className="text-[11px] mt-1.5" style={{ color: colors.sub, opacity: 0.7 }}>
                            {discountError}
                          </p>
                        )}
                        {appliedDiscount && (
                          <p className="text-[11px] mt-1.5" style={{ color: colors.sub }}>
                            {appliedDiscount.code} −${appliedDiscount.discountAmount}
                          </p>
                        )}
                      </div>

                      {/* Real PayPal checkout */}
                      {paypalConfig?.clientId ? (
                        <div dir="ltr" className="pt-1 pb-2">
                          <PayPalTopUpCheckout
                            amount={String(
                              appliedDiscount ? appliedDiscount.finalAmount : selectedPackage.amountUsd
                            )}
                            packageId={selectedPkg!}
                            guildId={guildId!}
                            clientId={paypalConfig.clientId}
                            discountCode={appliedDiscount?.code}
                            onApprove={handleCapture}
                            onError={(err) => {
                              toast({
                                variant: "destructive",
                                title: _("خطأ في الدفع", "Payment error"),
                                description: String(err?.message || err),
                              });
                            }}
                          />
                        </div>
                      ) : (
                        <p className="text-center text-[13px] py-4" style={{ color: colors.sub }}>
                          {_("PayPal غير متاح حالياً", "PayPal is not available")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {view === "redeem" && (
                <div className="space-y-3">
                  <p className="text-[12px] px-2" style={{ color: colors.sub }}>
                    {_("أدخل كود الرصيد أو الاشتراك", "Enter your credit or subscription code")}
                  </p>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="XXXX-XXXX-XXXX"
                    className="w-full px-4 py-3.5 rounded-2xl text-[15px] font-mono text-center tracking-[0.25em] outline-none"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.6)",
                      border: `0.5px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
                      color: colors.text,
                    }}
                    data-testid="input-redeem-code"
                  />
                  <button
                    type="button"
                    onClick={handleRedeem}
                    disabled={redeeming || !code.trim()}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-[15px] font-semibold active:scale-[0.98] transition-transform disabled:opacity-40"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.92)",
                      color: isDark ? "#000" : "#fff",
                    }}
                    data-testid="button-redeem-confirm"
                  >
                    {redeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
                    {_("استبدال", "Redeem")}
                  </button>
                </div>
              )}

              {view === "history" && (
                <div className="space-y-1">
                  {recentTxns.length === 0 ? (
                    <p className="text-sm text-center py-8" style={{ color: colors.sub }}>
                      {_("لا توجد حركات بعد", "No transactions yet")}
                    </p>
                  ) : (
                    <>
                      {recentTxns.map((txn: any, i: number) => {
                        const isOut = txn.type === "debit" || txn.type === "refund";
                        const Icon = isOut ? ArrowDownRight : ArrowUpRight;
                        const labels: Record<string, [string, string]> = {
                          credit: ["إضافة", "Credit"],
                          debit: ["خصم", "Debit"],
                          refund: ["استرداد", "Refund"],
                          redeem: ["كود", "Redeem"],
                          subscription: ["اشتراك", "Subscription"],
                          topup: ["شحن", "Top-Up"],
                        };
                        const [ar, en] = labels[txn.type] || [txn.type, txn.type];
                        return (
                          <div
                            key={i}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${isAr ? "flex-row-reverse" : "flex-row"}`}
                          >
                            <div
                              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                              }}
                            >
                              <Icon className="w-3.5 h-3.5" style={{ color: colors.text }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-normal truncate" style={{ color: colors.text }}>
                                {txn.description || (isAr ? ar : en)}
                              </p>
                              <p className="text-[11px]" style={{ color: colors.sub }}>
                                {txn.createdAt
                                  ? new Date(txn.createdAt).toLocaleDateString(isAr ? "ar-EG" : "en-US")
                                  : "—"}
                              </p>
                            </div>
                            <p
                              className="text-[14px] font-medium tabular-nums shrink-0"
                              style={{ color: colors.text }}
                            >
                              {isOut ? "−" : "+"}${Math.abs(Number(txn.amount)).toFixed(2)}
                            </p>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuItem({
  icon, title, sub, onClick,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  const { isDark, colors } = useAppTheme();
  const { isAr } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors active:scale-[0.99] ${isAr ? "flex-row-reverse text-right" : "flex-row text-left"}`}
      style={{
        background: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.55)",
        border: `0.5px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}`,
      }}
    >
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
        style={{
          background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
          color: colors.text,
        }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-normal" style={{ color: colors.text }}>
          {title}
        </p>
        <p className="text-[11px]" style={{ color: colors.sub }}>
          {sub}
        </p>
      </div>
      <span className="text-[16px]" style={{ color: colors.sub, opacity: 0.5 }}>
        {isAr ? "‹" : "›"}
      </span>
    </button>
  );
}
