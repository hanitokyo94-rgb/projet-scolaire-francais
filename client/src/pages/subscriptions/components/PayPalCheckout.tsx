import { useState, useEffect } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import axios from "axios";
import { getSession } from "@/lib/auth";

interface PayPalConfig { clientId: string; planId: string; }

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
  const session = getSession();
  const [config, setConfig] = useState<PayPalConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setConfig(null);
    axios
      .get(`/api/paypal/config`, {
        params: { plan, yearly: String(yearly) },
        headers: { Authorization: `Bearer ${session?.token}` },
      })
      .then((r) => { if (!cancelled) setConfig(r.data); })
      .catch((err) => {
        if (cancelled) return;
        const e = err?.response?.data?.error;
        setError(
          e === "paypal_unavailable" || e === "plan_not_provisioned"
            ? (isAr ? "الدفع عبر PayPal غير متاح حالياً" : "PayPal is not available right now")
            : (isAr ? "تعذّر تحميل PayPal" : "Failed to load PayPal")
        );
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [plan, yearly]);

  if (loading) {
    return (
      <div className="h-12 rounded-xl flex items-center justify-center text-xs animate-pulse"
        style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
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
            const res = await axios.post(
              `/api/paypal/subscriptions/${guildId}/activate`,
              { subscriptionID: data.subscriptionID, plan, yearly, guildName },
              { headers: { Authorization: `Bearer ${session?.token}` } }
            );
            onSuccess(res.data.subscription);
          } catch (err: any) {
            setError(isAr ? "تعذّر تأكيد الاشتراك" : "Could not confirm the subscription");
          }
        }}
        onError={() => setError(isAr ? "حدث خطأ في PayPal" : "A PayPal error occurred")}
      />
    </PayPalScriptProvider>
  );
}
