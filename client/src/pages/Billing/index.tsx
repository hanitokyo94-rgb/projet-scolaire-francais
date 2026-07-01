import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, CreditCard, Zap, Calendar, RefreshCw, X, AlertTriangle,
  ArrowUpRight, BarChart3, Check, ShieldCheck, Sparkles, Crown, Infinity as InfinityIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { getSession } from "@/lib/auth";
import { PLANS, formatDate, daysLeft } from "../subscriptions/constants";
import { PayPalCheckout } from "../subscriptions/components/PayPalCheckout";

const ORANGE = "#E8380D";

function authHeaders() {
  const session = getSession();
  return { Authorization: `Bearer ${session?.token}` };
}

function resolveGuildName(guildId?: string): string {
  const session = getSession();
  try {
    const raw = localStorage.getItem(`guilds_cache_${session?.token}`);
    const cached = raw ? JSON.parse(raw) : [];
    const g = cached.find((x: any) => x.id === guildId);
    if (g?.name) return g.name;
  } catch { /* ignore */ }
  return guildId || "";
}

interface Subscription {
  id: string;
  plan: string;
  planCode?: string;
  code?: string;
  price?: string;
  provider?: string;
  status: string;
  activatedAt?: string;
  expiresAt?: string;
  isTrial?: boolean;
  cancelAtPeriodEnd?: boolean;
}

interface PaypalDetails {
  provider: string | null;
  status?: string;
  nextBillingTime?: string | null;
  cancelAtPeriodEnd?: boolean;
}

export default function BillingPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const [, setLocation] = useLocation();
  const { isDark, colors } = useAppTheme();
  const { toast } = useToast();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const [sub, setSub] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<any>(null);
  const [details, setDetails] = useState<PaypalDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Subscribe-via-PayPal picker state
  const [selPlan, setSelPlan] = useState<"pro" | "max">("pro");
  const [selYearly, setSelYearly] = useState(false);

  const loadData = async () => {
    if (!guildId) return;
    try {
      const [subRes, usageRes, detailsRes] = await Promise.all([
        axios.get(`/api/subscriptions/${guildId}`, { headers: authHeaders() }).catch(() => ({ data: { subscription: null } })),
        axios.get(`/api/usage/${guildId}`, { headers: authHeaders() }).catch(() => ({ data: null })),
        axios.get(`/api/paypal/subscriptions/${guildId}/details`, { headers: authHeaders() }).catch(() => ({ data: null })),
      ]);
      setSub(subRes.data.subscription || null);
      setUsage(usageRes.data);
      setDetails(detailsRes.data);
    } catch {
      /* handled per-request above */
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guildId]);

  const cancelAtPeriodEnd = Boolean(sub?.cancelAtPeriodEnd || details?.cancelAtPeriodEnd);
  const provider = details?.provider || sub?.provider || null;
  const isPaypal = provider === "paypal";

  const planCode = (sub?.planCode || "").toLowerCase();
  const planMeta = PLANS.find((p) => p.id === planCode);
  const isMax = planCode === "max";
  const isYearly = sub?.plan === "yearly";
  const planName = sub ? (isMax ? "MAX" : "PRO") : "FREE";
  const price = planMeta ? (isYearly ? planMeta.yearlyPrice : planMeta.monthlyPrice) : 0;

  const handleCancel = async () => {
    if (!guildId) return;
    setCancelling(true);
    try {
      if (isPaypal) {
        await axios.post(`/api/paypal/subscriptions/${guildId}/cancel`, {}, { headers: authHeaders() });
        toast({
          title: isAr ? "تم إيقاف التجديد" : "Auto-renew turned off",
          description: sub?.expiresAt
            ? (isAr ? `يبقى مفعّلاً حتى ${formatDate(sub.expiresAt, isAr)}` : `Stays active until ${formatDate(sub.expiresAt, isAr)}`)
            : undefined,
        });
      } else {
        await axios.delete(`/api/subscriptions/${guildId}`, { headers: authHeaders() });
        toast({ title: isAr ? "تم إلغاء الاشتراك" : "Subscription cancelled" });
      }
      setConfirmCancel(false);
      await loadData();
    } catch (err: any) {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: err?.response?.data?.error || (isAr ? "تعذّر الإلغاء" : "Cancel failed") });
    } finally {
      setCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: ORANGE }} />
      </div>
    );
  }

  const dailyLimit = usage?.dailyLimit;
  const paymentLabel = isPaypal
    ? "PayPal"
    : sub?.isTrial || provider === "trial"
      ? (isAr ? "تجربة مجانية" : "Free trial")
      : provider === "code"
        ? (isAr ? "رمز تفعيل" : "Redeem code")
        : (isAr ? "—" : "—");

  // Show the PayPal auto-renew subscribe section when there is no active
  // subscription (activate endpoint rejects an already-subscribed guild).
  const canSubscribe = !sub;
  const isMaxGradient = "linear-gradient(135deg, #7c3aed, #4f46e5)";

  const selMeta = PLANS.find((p) => p.id === selPlan)!;
  const selPrice = selYearly ? selMeta.yearlyPrice : selMeta.monthlyPrice;
  const selYearlySave = selMeta.monthlyPrice * 12 - selMeta.yearlyPrice;

  return (
    <div className="min-h-screen overflow-y-auto font-sans transition-colors duration-300" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 md:px-8 py-4 backdrop-blur-xl" style={{ background: isDark ? "rgba(17,17,17,0.75)" : "rgba(255,255,255,0.75)", borderBottom: `1px solid ${colors.border}` }}>
        <div className={`max-w-3xl mx-auto flex flex-col gap-1.5 ${isAr ? "text-right" : "text-left"}`}>
          <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
            <CreditCard className="w-6 h-6" style={{ color: ORANGE }} />
            <h1 className="text-2xl font-bold tracking-tight">{isAr ? "الفواتير والاشتراك" : "Billing"}</h1>
          </div>
          <p className="text-sm" style={{ color: colors.sub }}>
            {isAr ? "خطتك الحالية، طريقة الدفع، التجديد التلقائي، والاستهلاك." : "Your plan, payment method, auto-renewal, and usage."}
          </p>
        </div>
      </div>

      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Current plan — hero card */}
          <section
            className="relative p-6 rounded-2xl overflow-hidden"
            style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          >
            {/* accent glow */}
            <div
              className="absolute -top-16 opacity-[0.12] w-56 h-56 rounded-full blur-3xl pointer-events-none"
              style={{ background: planName === "MAX" ? "#7c3aed" : ORANGE, [isAr ? "left" : "right"]: -20 }}
            />
            <div className={`relative flex items-start justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className={isAr ? "text-right" : "text-left"}>
                <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : ""}`}>
                  <span
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                    style={{ background: planName === "MAX" ? isMaxGradient : planName === "PRO" ? ORANGE : colors.sub }}
                  >
                    {planName === "MAX" ? <InfinityIcon className="w-3.5 h-3.5" /> : planName === "PRO" ? <Crown className="w-3.5 h-3.5" /> : null}
                    {planName}
                  </span>
                  {sub && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-medium" style={{ background: colors.bg, color: colors.sub, border: `1px solid ${colors.border}` }}>
                      {isYearly ? (isAr ? "سنوي" : "Yearly") : (isAr ? "شهري" : "Monthly")}
                    </span>
                  )}
                  {sub && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide"
                      style={{
                        background: cancelAtPeriodEnd ? "rgba(208,82,74,0.12)" : "rgba(34,197,94,0.12)",
                        color: cancelAtPeriodEnd ? "#D0524A" : "#22c55e",
                      }}
                    >
                      {cancelAtPeriodEnd ? (isAr ? "ينتهي قريباً" : "Ending") : (isAr ? "نشط" : "Active")}
                    </span>
                  )}
                </div>
                {sub ? (
                  <p className="text-sm mt-3 flex items-baseline gap-1" style={{ color: colors.sub }}>
                    {price > 0 && <span className="text-2xl font-bold" style={{ color: colors.text }}>${price}</span>}
                    {price > 0 && <span>/ {isYearly ? (isAr ? "سنة" : "yr") : (isAr ? "شهر" : "mo")}</span>}
                    {sub.isTrial && <span className="text-base font-semibold" style={{ color: colors.text }}>{isAr ? "تجربة مجانية" : "Free trial"}</span>}
                  </p>
                ) : (
                  <p className="text-sm mt-3" style={{ color: colors.sub }}>
                    {isAr ? "أنت على الخطة المجانية — فعّل التجديد التلقائي بالأسفل." : "You're on the free plan — enable auto-renew below."}
                  </p>
                )}
              </div>
              {sub?.expiresAt && (
                <div className={`shrink-0 ${isAr ? "text-left" : "text-right"}`}>
                  <p className="text-4xl font-bold leading-none" style={{ color: ORANGE }}>{daysLeft(sub.expiresAt)}</p>
                  <p className="text-xs mt-1" style={{ color: colors.sub }}>{isAr ? "يوم متبقٍ" : "days left"}</p>
                </div>
              )}
            </div>

            {/* progress bar toward expiry */}
            {sub?.expiresAt && sub.activatedAt && (
              <div className="relative mt-5">
                {(() => {
                  const start = new Date(sub.activatedAt).getTime();
                  const end = new Date(sub.expiresAt).getTime();
                  const pct = Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
                  return (
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: colors.bg }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: planName === "MAX" ? isMaxGradient : ORANGE }} />
                    </div>
                  );
                })()}
              </div>
            )}

            {sub?.expiresAt && (
              <p className={`relative text-xs mt-4 flex items-center gap-1.5 ${isAr ? "flex-row-reverse" : ""}`} style={{ color: colors.sub }}>
                <Calendar className="w-3.5 h-3.5" />
                {cancelAtPeriodEnd
                  ? (isAr ? `ينتهي في ${formatDate(sub.expiresAt, isAr)}` : `Ends on ${formatDate(sub.expiresAt, isAr)}`)
                  : (isAr ? `يتجدد في ${formatDate(sub.expiresAt, isAr)}` : `Renews on ${formatDate(sub.expiresAt, isAr)}`)}
              </p>
            )}

            {/* feature list of current plan */}
            {planMeta && (
              <div className="relative mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(isAr ? planMeta.featuresAr : planMeta.features).map((f, i) => (
                  <div key={i} className={`flex items-center gap-2 text-xs ${isAr ? "flex-row-reverse text-right" : ""}`} style={{ color: colors.sub }}>
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: planName === "MAX" ? "#7c3aed" : ORANGE }} />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Payment & renewal */}
          {sub && (
            <section className="p-6 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
              <h2 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: colors.sub }}>
                {isAr ? "الدفع والتجديد" : "Payment & Renewal"}
              </h2>

              <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : ""}`}>
                  <CreditCard className="w-4 h-4" style={{ color: colors.sub }} />
                  <span className="text-sm" style={{ color: colors.text }}>{isAr ? "طريقة الدفع" : "Payment method"}</span>
                </div>
                <span className="text-sm font-medium" style={{ color: colors.text }}>{paymentLabel}</span>
              </div>

              {isPaypal && details?.nextBillingTime && !cancelAtPeriodEnd && (
                <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                  <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : ""}`}>
                    <Calendar className="w-4 h-4" style={{ color: colors.sub }} />
                    <span className="text-sm" style={{ color: colors.text }}>{isAr ? "الفاتورة القادمة" : "Next billing"}</span>
                  </div>
                  <span className="text-sm font-medium" style={{ color: colors.text }}>{formatDate(details.nextBillingTime, isAr)}</span>
                </div>
              )}

              {/* Auto-renew row */}
              <div className={`flex items-center justify-between pt-2 ${isAr ? "flex-row-reverse" : ""}`} style={{ borderTop: `1px solid ${colors.border}` }}>
                <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : ""}`}>
                  <RefreshCw className="w-4 h-4" style={{ color: colors.sub }} />
                  <div className={isAr ? "text-right" : "text-left"}>
                    <p className="text-sm" style={{ color: colors.text }}>{isAr ? "التجديد التلقائي" : "Auto-renew"}</p>
                    <p className="text-xs" style={{ color: colors.sub }}>
                      {isPaypal
                        ? cancelAtPeriodEnd
                          ? (isAr ? `لن يتجدد — ينتهي في ${sub.expiresAt ? formatDate(sub.expiresAt, isAr) : ""}` : `Will not renew — ends ${sub.expiresAt ? formatDate(sub.expiresAt, isAr) : ""}`)
                          : (isAr ? "مفعّل — يتجدد تلقائياً عبر PayPal" : "On — renews automatically via PayPal")
                        : (isAr ? "يدوي — بدون تجديد تلقائي" : "Manual — no auto-renew")}
                    </p>
                  </div>
                </div>
                {!cancelAtPeriodEnd && (
                  <button
                    onClick={() => setConfirmCancel(true)}
                    className="text-[12px] font-semibold px-3.5 py-2 rounded-xl transition-colors hover:bg-red-500/10 shrink-0"
                    style={{ color: "#D0524A", border: `1px solid ${colors.border}` }}
                  >
                    {isPaypal ? (isAr ? "إيقاف التجديد" : "Turn off") : (isAr ? "إلغاء" : "Cancel")}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Subscribe via PayPal — enable auto-renew directly from this page */}
          {canSubscribe && (
            <section className="p-6 rounded-2xl space-y-5" style={{ background: colors.card, border: `1px solid ${ORANGE}55` }}>
              <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse text-right" : ""}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "rgba(232,56,13,0.12)" }}>
                  <Sparkles className="w-5 h-5" style={{ color: ORANGE }} />
                </div>
                <div className={isAr ? "text-right" : "text-left"}>
                  <h2 className="text-sm font-bold" style={{ color: colors.text }}>
                    {isAr ? "فعّل التجديد التلقائي عبر PayPal" : "Enable auto-renew with PayPal"}
                  </h2>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {isAr ? "اختر خطتك، و PayPal يسحب تلقائياً كل دورة." : "Pick a plan — PayPal charges automatically each cycle."}
                  </p>
                </div>
              </div>

              {/* Billing cycle toggle */}
              <div className="flex items-center justify-center">
                <div className="inline-flex p-1 rounded-full" style={{ background: colors.bg, border: `1px solid ${colors.border}` }}>
                  {[
                    { key: false, label: isAr ? "شهري" : "Monthly" },
                    { key: true, label: isAr ? "سنوي" : "Yearly" },
                  ].map((c) => (
                    <button
                      key={String(c.key)}
                      onClick={() => setSelYearly(c.key)}
                      className="px-5 py-1.5 rounded-full text-xs font-semibold transition-all"
                      style={{ background: selYearly === c.key ? ORANGE : "transparent", color: selYearly === c.key ? "#fff" : colors.sub }}
                    >
                      {c.label}
                      {c.key && <span className="ml-1 opacity-90">{isAr ? "· وفّر" : "· save"}</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Plan picker */}
              <div className="grid grid-cols-2 gap-3">
                {PLANS.map((p) => {
                  const sel = selPlan === p.id;
                  const pMax = p.id === "max";
                  const pPrice = selYearly ? p.yearlyPrice : p.monthlyPrice;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelPlan(p.id as "pro" | "max")}
                      className="relative p-4 rounded-2xl text-left transition-all"
                      style={{
                        background: sel ? (pMax ? "rgba(124,58,237,0.08)" : "rgba(232,56,13,0.08)") : colors.bg,
                        border: `1.5px solid ${sel ? (pMax ? "#7c3aed" : ORANGE) : colors.border}`,
                      }}
                    >
                      <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                        <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: colors.text }}>
                          {pMax ? <InfinityIcon className="w-4 h-4" style={{ color: "#7c3aed" }} /> : <Crown className="w-4 h-4" style={{ color: ORANGE }} />}
                          {p.name}
                        </span>
                        <span className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: sel ? (pMax ? "#7c3aed" : ORANGE) : "transparent", border: sel ? "none" : `1.5px solid ${colors.border}` }}>
                          {sel && <Check className="w-3 h-3 text-white" />}
                        </span>
                      </div>
                      <p className={`mt-2 ${isAr ? "text-right" : ""}`}>
                        <span className="text-xl font-bold" style={{ color: colors.text }}>${pPrice}</span>
                        <span className="text-xs" style={{ color: colors.sub }}> / {selYearly ? (isAr ? "سنة" : "yr") : (isAr ? "شهر" : "mo")}</span>
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* selected summary */}
              <div className={`flex items-center justify-between text-xs px-1 ${isAr ? "flex-row-reverse" : ""}`} style={{ color: colors.sub }}>
                <span>{isAr ? "الإجمالي لكل دورة" : "Total per cycle"}</span>
                <span className="font-bold" style={{ color: colors.text }}>
                  ${selPrice} {selYearly && selYearlySave > 0 && <span style={{ color: "#22c55e" }}>({isAr ? `توفير $${selYearlySave}` : `save $${selYearlySave}`})</span>}
                </span>
              </div>

              {/* PayPal button (reuses the proven checkout component) */}
              <PayPalCheckout
                key={`${selPlan}-${selYearly}`}
                plan={selPlan}
                yearly={selYearly}
                guildId={guildId!}
                guildName={resolveGuildName(guildId)}
                isAr={isAr}
                onSuccess={() => {
                  toast({ title: isAr ? "تم تفعيل الاشتراك 🎉" : "Subscription activated 🎉", description: isAr ? "التجديد التلقائي مفعّل الآن." : "Auto-renew is now on." });
                  loadData();
                }}
              />

              <div className={`flex items-center justify-center gap-1.5 text-[11px] ${isAr ? "flex-row-reverse" : ""}`} style={{ color: colors.sub }}>
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: "#22c55e" }} />
                {isAr ? "دفع آمن عبر PayPal — يمكنك الإلغاء في أي وقت." : "Secure PayPal checkout — cancel anytime."}
              </div>
            </section>
          )}

          {/* Usage summary */}
          {usage && (
            <section className="p-6 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
              <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                <h2 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: colors.sub }}>
                  {isAr ? "الاستهلاك" : "Usage"}
                </h2>
                <button
                  onClick={() => setLocation(`/dashboard/${guildId}/usage`)}
                  className="flex items-center gap-1.5 text-[12px] font-semibold transition-opacity hover:opacity-70"
                  style={{ color: ORANGE }}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  {isAr ? "عرض التفاصيل" : "View full usage"}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: isAr ? "إجمالي الإجراءات" : "Total actions", value: (usage.totalActions ?? 0).toLocaleString() },
                  { label: isAr ? "هذا الشهر" : "This month", value: (usage.monthlyActions ?? 0).toLocaleString() },
                  {
                    label: isAr ? "الحد اليومي" : "Daily limit",
                    value: isMax ? "∞" : dailyLimit ? `${dailyLimit.remaining}/${dailyLimit.limit}` : "—",
                    sub: !isMax && dailyLimit ? (isAr ? "متبقٍ" : "left") : undefined,
                  },
                ].map((s, i) => (
                  <div key={i} className="p-4 rounded-xl" style={{ background: colors.bg, border: `1px solid ${colors.border}` }}>
                    <p className="text-[11px] mb-1.5" style={{ color: colors.sub }}>{s.label}</p>
                    <p className="text-xl font-bold" style={{ color: colors.text }}>{s.value}</p>
                    {s.sub && <p className="text-[10px] mt-0.5" style={{ color: colors.sub }}>{s.sub}</p>}
                  </div>
                ))}
              </div>
              {/* daily limit bar */}
              {!isMax && dailyLimit && (
                <div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: colors.bg }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (dailyLimit.used / dailyLimit.limit) * 100)}%`, background: dailyLimit.isReached ? "#D0524A" : ORANGE }} />
                  </div>
                  <p className="text-[10px] mt-1.5" style={{ color: colors.sub }}>
                    {isAr ? `استُخدم ${dailyLimit.used} من ${dailyLimit.limit} اليوم · يتجدد خلال ${dailyLimit.resetTimeLabel}` : `${dailyLimit.used} of ${dailyLimit.limit} used today · resets in ${dailyLimit.resetTimeLabel}`}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Change plan link (only when already subscribed) */}
          {sub && (
            <button
              onClick={() => setLocation("/dashboard/membership")}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold text-white transition-all hover:bg-orange-600 active:scale-[0.99] shadow-md shadow-orange-500/10"
              style={{ background: ORANGE }}
            >
              <Zap className="w-4 h-4" />
              {isAr ? "تغيير الخطة أو استخدام رمز" : "Change plan or use a code"}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {confirmCancel && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.5)" }}
            onClick={(e) => { if (e.target === e.currentTarget) setConfirmCancel(false); }}
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-3xl overflow-hidden"
              style={{ background: colors.card, border: `1px solid ${colors.border}` }}
              dir={isAr ? "rtl" : "ltr"}
            >
              <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${colors.border}` }}>
                <h3 className="font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" style={{ color: "#D0524A" }} />
                  {isPaypal ? (isAr ? "إيقاف التجديد التلقائي" : "Turn off auto-renew") : (isAr ? "إلغاء الاشتراك" : "Cancel subscription")}
                </h3>
                <button onClick={() => setConfirmCancel(false)}><X className="w-5 h-5" style={{ color: colors.sub }} /></button>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm leading-relaxed" style={{ color: colors.text }}>
                  {isPaypal
                    ? (isAr
                        ? `سيتوقف الدفع التلقائي عبر PayPal، لكن خطتك تبقى مفعّلة حتى ${sub?.expiresAt ? formatDate(sub.expiresAt, isAr) : "نهاية الفترة"}، ثم تنزل تلقائياً للخطة المجانية.`
                        : `PayPal will stop charging you, but your plan stays active until ${sub?.expiresAt ? formatDate(sub.expiresAt, isAr) : "the period ends"}, then downgrades to free.`)
                    : (isAr
                        ? "سيتم إلغاء الاشتراك فوراً وتنزل الخطة للمجانية. لن تسترجع الأيام المتبقية."
                        : "This cancels immediately and downgrades to free. You will lose the remaining days.")}
                </p>
              </div>
              <div className="px-5 py-4 flex gap-2" style={{ borderTop: `1px solid ${colors.border}` }}>
                <button onClick={() => setConfirmCancel(false)} className="flex-1 py-2.5 rounded-xl text-[14px] font-medium" style={{ background: colors.bg, color: colors.text }}>
                  {isAr ? "تراجع" : "Keep it"}
                </button>
                <button onClick={handleCancel} disabled={cancelling} className="flex-1 py-2.5 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: "#D0524A" }}>
                  {cancelling && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isPaypal ? (isAr ? "إيقاف التجديد" : "Turn off") : (isAr ? "إلغاء الآن" : "Cancel now")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
