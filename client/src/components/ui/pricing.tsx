import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { api, getApiErrorCode } from "@/lib/api";
interface PricingProps {
  lang?: string;
  guildId?: string;
  guildName?: string;
}
const plans = [
  {
    name: "Starter",
    nameAr: "مجاني",
    price: "Free",
    desc: "Current plan",
    descAr: "الخطة الحالية",
    features: ["Basic AI Response", "1 Server Limit", "1 Ticket Panel"],
    featuresAr: [
      "استجابة ذكاء اصطناعي أساسية",
      "سيرفر واحد",
      "لوحة تذاكر واحدة",
    ],
    codePlan: null,
  },
  {
    name: "Monthly",
    nameAr: "شهري",
    price: "$7.00",
    originalPrice: "$10.00",
    desc: "30 days — Billed monthly",
    descAr: "30 يوم — يُدفع شهرياً",
    features: [
      "All PRO Modules",
      "Priority Support",
      "3 Ticket Panels",
      "Custom Branding",
    ],
    featuresAr: [
      "جميع الوحدات PRO",
      "دعم أولوية",
      "3 لوحات تذاكر",
      "علامة تجارية مخصصة",
    ],
    popular: true,
    codePlan: "monthly",
  },
  {
    name: "Yearly",
    nameAr: "سنوي",
    price: "$70.00",
    desc: "365 days — Save 15%",
    descAr: "365 يوم — وفّر 15%",
    features: [
      "Everything in Monthly",
      "Lifetime History",
      "Early Feature Access",
    ],
    featuresAr: ["كل ما في الشهري", "سجل دائم", "وصول مبكر للمميزات"],
    codePlan: "yearly",
  },
];
export function PricingModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return null;
}
export function PricingPlans({
  lang = "en",
  guildId,
  guildName,
}: PricingProps) {
  const isAr = lang === "ar";
  const session = getSession();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);
  const [subLoading, setSubLoading] = useState(true);
  const [cancelLoading, setCancelLoading] = useState(false);
  useEffect(() => {
    const fetchSub = async () => {
      if (!guildId || !session?.token) {
        setSubLoading(false);
        return;
      }
      try {
        const res = await api.get(`/subscriptions/${guildId}`);
        setSubscription(res.data.subscription);
      } catch {
        setSubscription(null);
      } finally {
        setSubLoading(false);
      }
    };
    fetchSub();
  }, [guildId, success]);
  const handleRedeem = async () => {
    if (!code.trim()) {
      setError(isAr ? "أدخل الكود أولاً" : "Please enter a code");
      return;
    }
    if (!guildId) {
      setError(isAr ? "اختر سيرفر أولاً" : "Please select a server first");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await api.post("/subscriptions/redeem", {
        code: code.trim(),
        guildId,
        guildName: guildName || guildId,
      });
      setSuccess(true);
      setCode("");
    } catch (err) {
      const errCode = getApiErrorCode(err);
      const msgs: Record<string, { en: string; ar: string }> = {
        invalid_code: { en: "Invalid code", ar: "الكود غير صحيح" },
        code_used: { en: "Code already used", ar: "الكود مستخدم مسبقاً" },
        already_subscribed: {
          en: "Server already has an active subscription",
          ar: "السيرفر لديه اشتراك فعال مسبقاً",
        },
      };
      setError(
        msgs[errCode]?.[isAr ? "ar" : "en"] ||
          (isAr ? "حدث خطأ" : "An error occurred"),
      );
    } finally {
      setLoading(false);
    }
  };
  const handleCancel = async () => {
    if (!guildId || !session?.token) return;
    setCancelLoading(true);
    try {
      await api.delete(`/subscriptions/${guildId}`);
      setSubscription(null);
      setSuccess(false);
    } catch {
      setError(isAr ? "فشل إلغاء الاشتراك" : "Failed to cancel subscription");
    } finally {
      setCancelLoading(false);
    }
  };
  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString(isAr ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  const daysLeft = (iso: string) => {
    const diff = new Date(iso).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };
  if (subLoading) {
    return (
      <div className="h-32 bg-card border border-white/5 rounded-2xl animate-pulse" />
    );
  }
  return (
    <div className="space-y-4" dir={isAr ? "rtl" : "ltr"}>
      {" "}
      {/* Active Subscription Card */}{" "}
      {subscription && (
        <div className="p-5 bg-card border border-white/20 rounded-2xl space-y-4">
          {" "}
          <div className="flex items-center justify-between">
            {" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <div className="flex items-center gap-2">
                {" "}
                <h4 className="text-sm font-semibold text-white">
                  {" "}
                  {isAr
                    ? subscription.plan === "monthly"
                      ? "شهري"
                      : "سنوي"
                    : subscription.plan === "monthly"
                      ? "Monthly"
                      : "Yearly"}{" "}
                </h4>{" "}
                <span className="text-[9px] font-bold uppercase tracking-widest text-gray-400 border border-white/10 rounded-full px-2 py-0.5">
                  {" "}
                  {isAr ? "فعال" : "Active"}{" "}
                </span>{" "}
              </div>{" "}
              <p className="text-[10px] text-gray-600 mt-0.5">
                {" "}
                {isAr ? "تم التفعيل بواسطة:" : "Activated by:"}{" "}
                {subscription.userName}{" "}
              </p>{" "}
            </div>{" "}
            <p className="text-sm font-semibold">{subscription.price}</p>{" "}
          </div>{" "}
          <div className="h-px bg-white/5" />{" "}
          <div className="grid grid-cols-2 gap-3 text-xs">
            {" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <p className="text-[10px] text-gray-600 mb-1">
                {isAr ? "تاريخ التفعيل" : "Activated"}
              </p>{" "}
              <p className="text-white">
                {formatDate(subscription.activatedAt)}
              </p>{" "}
            </div>{" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <p className="text-[10px] text-gray-600 mb-1">
                {isAr ? "تاريخ الانتهاء" : "Expires"}
              </p>{" "}
              <p className="text-white">
                {formatDate(subscription.expiresAt)}
              </p>{" "}
            </div>{" "}
            <div className={`col-span-2 ${isAr ? "text-right" : "text-left"}`}>
              {" "}
              <p className="text-[10px] text-gray-600 mb-1">
                {isAr ? "الكود المستخدم" : "Code Used"}
              </p>{" "}
              <p className="font-mono text-white">{subscription.code}</p>{" "}
            </div>{" "}
          </div>{" "}
          {/* Days left bar */}{" "}
          <div className="space-y-1.5">
            {" "}
            <div className="flex justify-between text-[10px] text-gray-600">
              {" "}
              <span>{isAr ? "متبقي" : "Remaining"}</span>{" "}
              <span>
                {daysLeft(subscription.expiresAt)} {isAr ? "يوم" : "days"}
              </span>{" "}
            </div>{" "}
            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
              {" "}
              <div
                className="h-full bg-white/40 rounded-full transition-all"
                style={{
                  width: `${Math.min(100, (daysLeft(subscription.expiresAt) / subscription.durationDays) * 100)}%`,
                }}
              />{" "}
            </div>{" "}
          </div>{" "}
          <button
            onClick={handleCancel}
            disabled={cancelLoading}
            className="w-full h-9 rounded-[10px] border border-white/5 text-xs text-gray-600 hover:text-red-400/80 hover:border-red-400/20 transition-all disabled:opacity-40"
          >
            {" "}
            {cancelLoading
              ? "..."
              : isAr
                ? "إلغاء الاشتراك"
                : "Cancel Subscription"}{" "}
          </button>{" "}
        </div>
      )}{" "}
      {/* Plans */}{" "}
      {!subscription &&
        plans.map((plan) => (
          <div
            key={plan.name}
            className={`p-5 bg-card border rounded-2xl transition-all space-y-4 ${plan.popular ? "border-white/20" : "border-white/5 hover:border-white/10"}`}
          >
            {" "}
            <div className="flex items-center justify-between">
              {" "}
              <div className={isAr ? "text-right" : "text-left"}>
                {" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <h4 className="text-sm font-semibold text-white">
                    {" "}
                    {isAr ? plan.nameAr : plan.name}{" "}
                  </h4>{" "}
                  {plan.popular && (
                    <span className="text-[9px] font-bold uppercase tracking-widest text-gray-400 border border-white/10 rounded-full px-2 py-0.5">
                      {" "}
                      {isAr ? "الأشهر" : "Popular"}{" "}
                    </span>
                  )}{" "}
                </div>{" "}
                <p className="text-[10px] text-gray-600 mt-0.5">
                  {" "}
                  {isAr ? plan.descAr : plan.desc}{" "}
                </p>{" "}
              </div>{" "}
              <div className={isAr ? "text-left" : "text-right"}>
                {" "}
                <p className="text-lg font-semibold text-white">
                  {plan.price}
                </p>{" "}
                {plan.originalPrice && (
                  <p className="text-[10px] text-gray-600 line-through">
                    {plan.originalPrice}
                  </p>
                )}{" "}
              </div>{" "}
            </div>{" "}
            <div className="h-px bg-white/5" />{" "}
            <ul className={`space-y-1.5 ${isAr ? "text-right" : "text-left"}`}>
              {" "}
              {(isAr ? plan.featuresAr : plan.features).map((feature, idx) => (
                <li key={idx} className="text-xs text-gray-500">
                  {feature}
                </li>
              ))}{" "}
            </ul>{" "}
          </div>
        ))}{" "}
      {/* Code Redemption */}{" "}
      {!subscription && (
        <div className="p-5 bg-card border border-white/5 rounded-2xl space-y-4">
          {" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h4 className="text-sm font-semibold text-white">
              {" "}
              {isAr ? "استرداد كود اشتراك" : "Redeem Subscription Code"}{" "}
            </h4>{" "}
            <p className="text-[10px] text-gray-600 mt-0.5">
              {" "}
              {isAr
                ? "أدخل الكود الذي حصلت عليه لتفعيل الاشتراك"
                : "Enter the code you received to activate your subscription"}{" "}
            </p>{" "}
          </div>{" "}
          {success ? (
            <div className="py-4 text-center space-y-1">
              {" "}
              <p className="text-sm font-medium text-white">
                {" "}
                {isAr
                  ? "تم تفعيل الاشتراك بنجاح!"
                  : "Subscription activated successfully!"}{" "}
              </p>{" "}
              <p className="text-[10px] text-gray-600">
                {" "}
                {isAr
                  ? "سيرفرك الآن على خطة PRO"
                  : "Your server is now on the PRO plan"}{" "}
              </p>{" "}
            </div>
          ) : (
            <div className="space-y-3">
              {" "}
              <Input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError("");
                }}
                placeholder={
                  isAr ? "مثال: MONTH-DROX-2026" : "e.g. MONTH-DROX-2026"
                }
                className="font-mono bg-black/30 border-white/10 h-11 rounded-xl text-sm placeholder:text-gray-700 focus:ring-1 focus:ring-white/20 uppercase"
                onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
              />{" "}
              {error && <p className="text-xs text-red-400/80">{error}</p>}{" "}
              {!guildId && (
                <p className="text-[10px] text-gray-600">
                  {" "}
                  {isAr
                    ? "⚠ اختر سيرفراً من القائمة العلوية لتفعيل الاشتراك"
                    : "⚠ Select a server from the top menu to activate"}{" "}
                </p>
              )}{" "}
              <button
                onClick={handleRedeem}
                disabled={loading || !guildId}
                className="w-full h-10 rounded-[10px] bg-white text-black text-xs font-semibold hover:bg-white/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {" "}
                {loading ? "..." : isAr ? "تفعيل الكود" : "Activate Code"}{" "}
              </button>{" "}
            </div>
          )}{" "}
        </div>
      )}{" "}
    </div>
  );
}
