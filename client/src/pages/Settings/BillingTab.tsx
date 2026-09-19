import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Calendar, CreditCard, Crown, InfinityIcon, Receipt, Sparkles } from "@/components/ui/glass-icons";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { usePlans } from "@/hooks/usePlans";
import { formatDate, daysLeft } from "@/pages/subscriptions/constants";
import { cl, ToggleSwitch, Divider, SectionLabel } from "./SharedComponents";

interface MySub {
  guildId: string;
  guildName?: string;
  guildIcon?: string | null;
  plan?: string;
  planCode?: string;
  price?: string;
  status: string;
  activatedAt?: string;
  expiresAt?: string;
  isTrial?: boolean;
  cancelAtPeriodEnd?: boolean;
  provider?: string;
}

interface Txn {
  id: string;
  guildId: string;
  type: string;
  amount: string;
  description?: string;
  createdAt: string;
}

const TXN_LABELS: Record<string, [string, string]> = {
  topup: ["شحن رصيد", "Top-up"],
  subscription: ["اشتراك", "Subscription"],
  redeem: ["كود رصيد", "Code redeem"],
  credit: ["إضافة رصيد", "Credit"],
  debit: ["استخدام AI", "AI usage"],
  refund: ["استرداد", "Refund"],
  gift: ["هدية", "Gift"],
};

export function BillingTab({ isDark }: { isDark: boolean }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");

  useEffect(() => {
    const handler = () => setLang(localStorage.getItem("ui-lang") || "en");
    window.addEventListener("lang-change", handler);
    return () => window.removeEventListener("lang-change", handler);
  }, []);

  const isAr = lang === "ar";
  const L = (ar: string, en: string) => (isAr ? ar : en);

  return (
    <div>
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          background: cl(isDark, "#F5F5F7", "#2C2C2E"),
          border: `1px solid ${cl(isDark, "#E5E5EA", "#38383A")}`,
        }}
      >
        <button
          onClick={() => setOpen(true)}
          className={`w-full flex items-center gap-3 px-4 py-3.5 transition-colors ${
            isAr ? "flex-row-reverse text-right" : "flex-row text-left"
          }`}
        >
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{
              background: cl(isDark, "#E5E5EA", "#3A3A3C"),
              color: cl(isDark, "#1C1C1E", "#FFFFFF"),
            }}
          >
            <CreditCard className="w-[18px] h-[18px]" />
          </span>
          <span className="flex-1 min-w-0">
            <span
              className="block text-[15px] font-semibold"
              style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
            >
              {L("الاشتراكات والمدفوعات", "Subscriptions & Payments")}
            </span>
            <span className="block text-[12px] mt-0.5" style={{ color: "#8E8E93" }}>
              {L(
                "كل اشتراكاتك ومدفوعاتك والتحكم بالتجديد التلقائي",
                "All your subscriptions, payments and auto-renew control"
              )}
            </span>
          </span>
          <ChevronRight
            className="w-[18px] h-[18px] shrink-0"
            style={{ color: "#8E8E93", transform: isAr ? "scaleX(-1)" : undefined }}
          />
        </button>
      </div>

      {open && <BillingModal isDark={isDark} isAr={isAr} onClose={() => setOpen(false)} />}
    </div>
  );
}

function BillingModal({
  isDark,
  isAr,
  onClose,
}: {
  isDark: boolean;
  isAr: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { data: plansData } = usePlans();
  const plans = plansData?.plans ?? [];

  const { data: subsData, isLoading: subsLoading } = useQuery<{ subscriptions: MySub[] }>({
    queryKey: ["/api/mybilling"],
    queryFn: () => api.get("/mybilling").then((r) => r.data),
  });
  const { data: txnsData, isLoading: txnsLoading } = useQuery<unknown>({
    queryKey: ["/api/transactions"],
    queryFn: () => api.get("/transactions").then((r) => r.data),
  });

  const subs = subsData?.subscriptions ?? [];
  const txns = (Array.isArray(txnsData) ? txnsData : []) as Txn[];

  const guildNames = useMemo(() => {
    const m: Record<string, string> = {};
    subs.forEach((s) => (m[s.guildId] = s.guildName || s.guildId));
    return m;
  }, [subs]);

  const [busyGuild, setBusyGuild] = useState<string | null>(null);

  const setAutoRenew = async (sub: MySub, enabled: boolean) => {
    if (busyGuild) return;
    setBusyGuild(sub.guildId);
    try {
      if (!enabled) {
        await api.post(`/paypal/subscriptions/${sub.guildId}/cancel`);
        toast({
          title: isAr ? "تم إيقاف التجديد" : "Auto-renew disabled",
          description: sub.expiresAt
            ? isAr
              ? `سينتهي الاشتراك في ${formatDate(sub.expiresAt, true)}`
              : `Subscription ends on ${formatDate(sub.expiresAt, false)}`
            : undefined,
        });
        qc.setQueryData<{ subscriptions: MySub[] }>(["/api/mybilling"], (old) =>
          old
            ? {
                subscriptions: old.subscriptions.map((s) =>
                  s.guildId === sub.guildId ? { ...s, cancelAtPeriodEnd: true } : s
                ),
              }
            : old
        );
      } else {
        try {
          await api.post(`/subscriptions/${sub.guildId}/auto-renew`, { enabled: true });
          toast({ title: isAr ? "تم تفعيل التجديد" : "Auto-renew enabled" });
          qc.setQueryData<{ subscriptions: MySub[] }>(["/api/mybilling"], (old) =>
            old
              ? {
                  subscriptions: old.subscriptions.map((s) =>
                    s.guildId === sub.guildId ? { ...s, cancelAtPeriodEnd: false } : s
                  ),
                }
              : old
          );
        } catch (err: any) {
          if (err?.response?.status === 409) {
            toast({
              variant: "destructive",
              title: isAr ? "يتطلب إعادة اشتراك" : "Resubscribe required",
              description: isAr
                ? "هذا الاشتراك عبر PayPal أُلغي نهائياً — اشترك مجدداً لتفعيل التجديد التلقائي."
                : "This PayPal subscription was permanently cancelled — subscribe again to re-enable auto-renew.",
            });
            return;
          }
          throw err;
        }
      }
    } catch {
      toast({
        variant: "destructive",
        title: isAr ? "تعذّر التحديث" : "Update failed",
        description: isAr ? "حدث خطأ، حاول مجدداً." : "Something went wrong, try again.",
      });
    } finally {
      setBusyGuild(null);
    }
  };

  const L = (ar: string, en: string) => (isAr ? ar : en);

  const planMetaFor = (sub: MySub) => {
    const code = (sub.planCode || sub.plan || "").toLowerCase();
    return { code, meta: plans.find((p: any) => p.code.toLowerCase() === code) };
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(16px)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] overflow-hidden flex flex-col rounded-t-[28px] sm:rounded-[28px] animate-in fade-in zoom-in-95 duration-200"
        style={{
          background: cl(isDark, "rgba(249,249,249,0.9)", "rgba(28,28,32,0.9)"),
          backdropFilter: "blur(40px) saturate(180%)",
          WebkitBackdropFilter: "blur(40px) saturate(180%)",
          border: `0.5px solid ${cl(isDark, "rgba(0,0,0,0.08)", "rgba(255,255,255,0.12)")}`,
          color: cl(isDark, "#1C1C1E", "#FFFFFF"),
        }}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div
            className="w-9 h-1 rounded-full"
            style={{ background: cl(isDark, "rgba(0,0,0,0.18)", "rgba(255,255,255,0.25)") }}
          />
        </div>

        <div className={`flex items-center gap-2 px-5 pt-3 pb-3 ${isAr ? "flex-row-reverse" : ""}`}>
          <div className="flex-1 min-w-0 text-center">
            <h2 className="text-[16px] font-bold">
              {L("الاشتراكات والمدفوعات", "Subscriptions & Payments")}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full px-2.5 py-0.5 text-[13px] font-medium shrink-0"
            style={{ background: cl(isDark, "rgba(0,0,0,0.06)", "rgba(255,255,255,0.10)") }}
          >
            {L("إغلاق", "Done")}
          </button>
        </div>
        <div
          className="h-px mx-5"
          style={{ background: cl(isDark, "rgba(0,0,0,0.07)", "rgba(255,255,255,0.08)") }}
        />

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <div>
            <SectionLabel
              title={L("اشتراكاتي", "My subscriptions")}
              subtitle={L("التحكم بالتجديد التلقائي لكل سيرفر", "Control auto-renewal per server")}
              isDark={isDark}
            />
            {subsLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} className="rounded-2xl p-3.5 flex items-center gap-3" style={{ background: cl(isDark, "rgba(0,0,0,0.03)", "rgba(255,255,255,0.05)") }}>
                    <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-2/3 rounded-md" />
                      <Skeleton className="h-2.5 w-1/3 rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            ) : subs.length === 0 ? (
              <p className="text-[13px] py-4 text-center" style={{ color: "#8E8E93" }}>
                {L("لا توجد اشتراكات بعد", "No subscriptions yet")}
              </p>
            ) : (
              <div className="space-y-2">
                {subs.map((sub) => {
                  const { code, meta } = planMetaFor(sub);
                  const isMax = code.includes("max");
                  const isYearly = sub.plan === "yearly";
                  const active = sub.status === "active";
                  const ending = active && Boolean(sub.cancelAtPeriodEnd);
                  const autoRenew = active && !sub.cancelAtPeriodEnd;
                  const planName = sub.isTrial
                    ? L("تجربة", "Trial")
                    : isMax
                    ? "MAX"
                    : meta?.name || (meta as any)?.displayName || "PRO";
                  const price = meta ? (isYearly ? meta.yearlyPrice : meta.monthlyPrice) : 0;

                  return (
                    <div
                      key={sub.guildId}
                      className="rounded-2xl p-3.5"
                      style={{
                        background: cl(isDark, "rgba(0,0,0,0.03)", "rgba(255,255,255,0.05)"),
                        border: `0.5px solid ${cl(isDark, "rgba(0,0,0,0.06)", "rgba(255,255,255,0.08)")}`,
                      }}
                    >
                      <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse" : ""}`}>
                        {sub.guildIcon ? (
                          <img src={sub.guildIcon} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                        ) : (
                          <span
                            className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0"
                            style={{
                              background: cl(isDark, "#E5E5EA", "#3A3A3C"),
                              color: cl(isDark, "#1C1C1E", "#FFFFFF"),
                            }}
                          >
                            {(sub.guildName || sub.guildId).slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold truncate">{sub.guildName || sub.guildId}</p>
                          <div className={`flex items-center gap-1.5 mt-0.5 flex-wrap ${isAr ? "flex-row-reverse" : ""}`}>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                background: isMax
                                  ? "rgba(124,58,237,0.14)"
                                  : sub.isTrial
                                  ? "rgba(255,149,0,0.14)"
                                  : "rgba(0,122,255,0.14)",
                                color: isMax ? "#a78bfa" : sub.isTrial ? "#fbbf24" : "#60a5fa",
                              }}
                            >
                              {isMax ? (
                                <InfinityIcon className="w-3 h-3" />
                              ) : sub.isTrial ? (
                                <Sparkles className="w-3 h-3" />
                              ) : (
                                <Crown className="w-3 h-3" />
                              )}
                              {planName}
                            </span>
                            {price > 0 && !sub.isTrial && (
                              <span className="text-[10px]" style={{ color: "#8E8E93" }}>
                                ${price}/{isYearly ? L("سنة", "yr") : L("شهر", "mo")}
                              </span>
                            )}
                            {active && (
                              <span
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                                style={{
                                  background: ending ? "rgba(255,59,48,0.12)" : "rgba(52,199,89,0.12)",
                                  color: ending ? "#FF3B30" : "#34C759",
                                }}
                              >
                                {ending ? L("ينتهي قريباً", "Ending") : L("نشط", "Active")}
                              </span>
                            )}
                            {!active && (
                              <span
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                                style={{ background: "rgba(142,142,147,0.14)", color: "#8E8E93" }}
                              >
                                {L("منتهي", "Expired")}
                              </span>
                            )}
                          </div>
                        </div>
                        {active && sub.expiresAt && (
                          <div className={`shrink-0 ${isAr ? "text-left" : "text-right"}`}>
                            <p
                              className="text-lg font-bold leading-none"
                              style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
                            >
                              {daysLeft(sub.expiresAt)}
                            </p>
                            <p className="text-[9px] mt-0.5" style={{ color: "#8E8E93" }}>
                              {L("يوم", "days")}
                            </p>
                          </div>
                        )}
                      </div>

                      {active && (
                        <>
                          <div
                            className="h-px my-3"
                            style={{ background: cl(isDark, "rgba(0,0,0,0.06)", "rgba(255,255,255,0.07)") }}
                          />
                          <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                            <div className={`flex items-center gap-1.5 ${isAr ? "flex-row-reverse" : ""}`}>
                              <Calendar className="w-3.5 h-3.5" style={{ color: "#8E8E93" }} />
                              <span className="text-[12px]" style={{ color: "#8E8E93" }}>
                                {sub.expiresAt
                                  ? ending
                                    ? L(`ينتهي في ${formatDate(sub.expiresAt, true)}`, `Ends on ${formatDate(sub.expiresAt, false)}`)
                                    : L(`يتجدد في ${formatDate(sub.expiresAt, true)}`, `Renews on ${formatDate(sub.expiresAt, false)}`)
                                  : "—"}
                              </span>
                            </div>
                            <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                              <span className="text-[12px]" style={{ color: "#8E8E93" }}>
                                {L("تجديد تلقائي", "Auto-renew")}
                              </span>
                              {busyGuild === sub.guildId ? (
                                <Skeleton className="w-8 h-4.5 rounded-full" />
                              ) : (
                                <ToggleSwitch
                                  enabled={autoRenew}
                                  onChange={(v) => setAutoRenew(sub, v)}
                                  isDark={isDark}
                                />
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Divider isDark={isDark} />

          <div>
            <SectionLabel
              title={L("مدفوعاتي", "My payments")}
              subtitle={L("كل معاملات الدفع والرصيد", "All payment and credit transactions")}
              isDark={isDark}
            />
            {txnsLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 px-2 py-2">
                    <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-1/2 rounded-md" />
                      <Skeleton className="h-2.5 w-1/4 rounded-md" />
                    </div>
                    <Skeleton className="h-3.5 w-14 rounded-md shrink-0" />
                  </div>
                ))}
              </div>
            ) : txns.length === 0 ? (
              <p className="text-[13px] py-4 text-center" style={{ color: "#8E8E93" }}>
                {L("لا توجد مدفوعات بعد", "No payments yet")}
              </p>
            ) : (
              <div className="space-y-1">
                {txns.slice(0, 30).map((txn) => {
                  const [ar, en] = TXN_LABELS[txn.type] || [txn.type, txn.type];
                  const isOut = txn.type === "debit" || txn.type === "refund";
                  const amount = Math.abs(Number(txn.amount) || 0);
                  return (
                    <div
                      key={txn.id}
                      className={`flex items-center gap-3 px-2 py-2.5 rounded-xl ${isAr ? "flex-row-reverse" : ""}`}
                    >
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: cl(isDark, "rgba(0,0,0,0.04)", "rgba(255,255,255,0.06)") }}
                      >
                        <Receipt className="w-4 h-4" style={{ color: "#8E8E93" }} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-[13px] font-medium truncate"
                          style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
                        >
                          {txn.description || (isAr ? ar : en)}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: "#8E8E93" }}>
                          {guildNames[txn.guildId] || txn.guildId} ·{" "}
                          {txn.createdAt
                            ? new Date(txn.createdAt).toLocaleDateString(isAr ? "ar-EG" : "en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : "—"}
                        </p>
                      </div>
                      <span
                        className="text-[14px] font-bold tabular-nums shrink-0"
                        style={{ color: isOut ? "#FF3B30" : "#34C759" }}
                      >
                        {isOut ? "−" : "+"}${amount.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
