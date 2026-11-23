import { useState, useEffect } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { Check, X, Loader2 } from "lucide-react";
import { Tag } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
import { PLANS } from "../constants";

interface PayPalConfig {
  clientId: string;
  planId: string;
}

interface AppliedDiscount {
  code: string;
  discountAmount: number;
  finalAmount: number;
}

export function PayPalCheckout({
  plan,
  yearly,
  guildId,
  guildName,
  isAr,
  onSuccess,
}: {
  plan: string;
  yearly: boolean;
  guildId: string;
  guildName: string;
  isAr: boolean;
  onSuccess: (sub: any) => void;
}) {
  const [config, setConfig] = useState<PayPalConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Discount code state
  const [discountInput, setDiscountInput] = useState("");
  const [validatingDiscount, setValidatingDiscount] = useState(false);
  const [discountError, setDiscountError] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<AppliedDiscount | null>(null);

  // Compute base amount from constants
  const planMeta = PLANS.find((p) => p.id === (plan || "").toLowerCase());
  const basePrice = planMeta ? (yearly ? planMeta.yearlyPrice : planMeta.monthlyPrice) : 0;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setConfig(null);
    api
      .get(`/paypal/config`, {
        params: { plan, yearly: String(yearly) },
      })
      .then((r) => {
        if (!cancelled) setConfig(r.data);
      })
      .catch((err) => {
        if (cancelled) return;
        const e = err?.response?.data?.error;
        setError(
          e === "paypal_unavailable" || e === "plan_not_provisioned"
            ? (isAr ? "الدفع عبر PayPal غير متاح حالياً" : "PayPal is not available right now")
            : (isAr ? "تعذّر تحميل PayPal" : "Failed to load PayPal")
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [plan, yearly]);

  const handleApplyDiscount = async () => {
    const code = discountInput.trim();
    if (!code) return;
    setValidatingDiscount(true);
    setDiscountError("");

    try {
      const res = await api.post("/discount/validate", {
        code,
        scope: "subscription",
        amount: basePrice,
        guildId,
      });

      if (res.data.valid) {
        setAppliedDiscount({
          code: res.data.code,
          discountAmount: res.data.discountAmount,
          finalAmount: res.data.finalAmount,
        });
        setDiscountError("");
      } else {
        const reason = res.data.reason;
        setDiscountError(
          reason === "expired"
            ? (isAr ? "كود الخصم منتهي الصلاحية" : "Discount code expired")
            : reason === "max_uses_reached"
            ? (isAr ? "تم استنفاد الحد الأقصى لاستخدام الكود" : "Maximum code uses reached")
            : reason === "already_used_by_user" || reason === "already_used_by_guild"
            ? (isAr ? "تم استخدام هذا الكود مسبقاً" : "Code already used")
            : reason === "scope_mismatch"
            ? (isAr ? "هذا الكود غير صالح للاشتراكات" : "Code not valid for subscriptions")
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

  if (loading) {
    return (
      <div
        className="h-12 rounded-xl flex items-center justify-center text-xs animate-pulse"
        style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}
      >
        {isAr ? "...جاري تحميل PayPal" : "Loading PayPal..."}
      </div>
    );
  }

  if (error || !config) {
    return (
      <p className="text-xs text-center py-2" style={{ color: "var(--destructive)" }}>
        {error || (isAr ? "PayPal غير متاح" : "PayPal unavailable")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Discount Code Input Section */}
      <div className="p-3 rounded-2xl border space-y-2" style={{ background: "hsl(var(--muted) / 0.5)", borderColor: "hsl(var(--border))" }}>
        <div className="flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs font-medium" style={{ color: "var(--foreground)" }}>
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
              placeholder={isAr ? "أدخل كود الخصم (مثلاً SAVE20)" : "Enter promo code (e.g. SAVE20)"}
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-amber-400"
              style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleApplyDiscount}
              disabled={validatingDiscount || !discountInput.trim()}
              className="px-3 py-1.5 rounded-[10px] text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 transition-all flex items-center gap-1 shrink-0"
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

        {appliedDiscount && basePrice > 0 && (
          <div className="flex justify-between items-center text-xs pt-1 border-t" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
            <span>{isAr ? "السعر بعد الخصم:" : "Final price:"}</span>
            <span className="font-bold" style={{ color: "hsl(var(--foreground))" }}>${appliedDiscount.finalAmount.toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* PayPal Buttons */}
      <PayPalScriptProvider
        options={{
          clientId: config.clientId,
          vault: true,
          intent: "subscription",
          components: "buttons",
        }}
      >
        <PayPalButtons
          style={{ layout: "vertical", shape: "pill", color: "gold", label: "subscribe" }}
          createSubscription={(_data, actions) =>
            actions.subscription.create({ plan_id: config.planId })
          }
          onApprove={async (data) => {
            try {
              const res = await api.post(`/paypal/subscriptions/${guildId}/activate`, {
                subscriptionID: data.subscriptionID,
                plan,
                yearly,
                guildName,
                discountCode: appliedDiscount?.code,
              });
              onSuccess(res.data.subscription);
            } catch {
              setError(isAr ? "تعذّر تأكيد الاشتراك" : "Could not confirm the subscription");
            }
          }}
          onError={() => setError(isAr ? "حدث خطأ في PayPal" : "A PayPal error occurred")}
        />
      </PayPalScriptProvider>
    </div>
  );
}
