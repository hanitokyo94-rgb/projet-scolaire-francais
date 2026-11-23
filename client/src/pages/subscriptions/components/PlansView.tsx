import { Crown, InfinityIcon, Sparkles } from "@/components/ui/glass-icons";
import { Plan } from "@/hooks/usePlans";
import { formatFeatures } from "../hooks/useSubscriptionHelpers";
interface Props {
  plans: any[];
  plansLoading: boolean;
  yearly: boolean;
  setYearly: (y: boolean) => void;
  onPickPlan: (plan: Plan, price: number) => void;
  isAr: boolean;
  colors: any;
  isDark: boolean;
}
export function PlansView({
  plans,
  plansLoading,
  yearly,
  setYearly,
  onPickPlan,
  isAr,
  colors,
  isDark,
}: Props) {
  const getPlanIcon = (code: string) => {
    const c = code.toLowerCase();
    if (c.includes("trial")) return <Sparkles className="w-5 h-5" />;
    if (c.includes("max")) return <InfinityIcon className="w-5 h-5" />;
    return <Crown className="w-5 h-5" />;
  };
  const getPlanColor = (code: string) => {
    const c = code.toLowerCase();
    if (c.includes("max")) return "#7c3aed";
    if (c.includes("pro") || c.includes("monthly")) return "#ffffff";
    if (c.includes("trial")) return "#9ca3af";
    return "#6b7280";
  };
  return (
    <div className="space-y-6">
      {" "}
      <div>
        {" "}
        <h1 className="text-xl font-semibold" style={{ color: colors.text }}>
          {" "}
          {isAr ? "اختر باقتك" : "Choose your plan"}{" "}
        </h1>{" "}
        <p className="text-sm mt-1" style={{ color: colors.sub }}>
          {" "}
          {isAr
            ? "اشترك واستمتع بكل المميزات"
            : "Subscribe and unlock all features"}{" "}
        </p>{" "}
      </div>{" "}
      <div
        className="flex rounded-lg p-0.5 w-fit"
        style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#F2F2F2" }}
      >
        {" "}
        <button
          onClick={() => setYearly(false)}
          className="px-4 py-1.5 rounded-[10px] text-xs font-medium transition-all"
          style={{
            background: !yearly ? colors.card : "transparent",
            color: !yearly ? colors.text : colors.sub,
            boxShadow: !yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none",
          }}
        >
          {" "}
          {isAr ? "شهري" : "Monthly"}{" "}
        </button>{" "}
        <button
          onClick={() => setYearly(true)}
          className="px-4 py-1.5 rounded-[10px] text-xs font-medium transition-all flex items-center gap-1.5"
          style={{
            background: yearly ? colors.card : "transparent",
            color: yearly ? colors.text : colors.sub,
            boxShadow: yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none",
          }}
        >
          {" "}
          {isAr ? "سنوي" : "Yearly"}{" "}
          {yearly && (
            <span
              className="text-[9px] px-1 rounded"
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              {" "}
              {Math.round(
                ((plans[0]?.monthlyPrice * 12 - plans[0]?.yearlyPrice) /
                  (plans[0]?.monthlyPrice * 12)) *
                  100,
              ) || 20}
              %{" "}
            </span>
          )}{" "}
        </button>{" "}
      </div>{" "}
      {plansLoading ? (
        <div className="flex justify-center py-20">
          {" "}
          <div className="w-8 h-8 border-4 border-t-[#ffffff] border-gray-200 rounded-full animate-spin" />{" "}
        </div>
      ) : plans.length === 0 ? (
        <div className="text-center py-16" style={{ color: colors.sub }}>
          {" "}
          <p>
            {isAr
              ? "لا توجد خطط متاحة حالياً"
              : "No plans available at the moment"}
          </p>{" "}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {" "}
          {plans.map((p) => {
            const price = yearly ? p.yearlyPrice : p.monthlyPrice;
            const isMax = p.code.toLowerCase().includes("max");
            const planColor = getPlanColor(p.code);
            const features = formatFeatures(p.features, isAr);
            return (
              <div
                key={p.code}
                onClick={() => onPickPlan(p, price)}
                className="group relative p-5 rounded-2xl border cursor-pointer transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                style={{
                  borderColor: isMax ? planColor : colors.border,
                  background: colors.card,
                  borderWidth: isMax ? 2 : 1,
                }}
              >
                {" "}
                {isMax && (
                  <span
                    className="absolute -top-2.5 end-4 text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                    style={{ background: planColor, color: "#fff" }}
                  >
                    {" "}
                    {isAr ? "الأكثر تميزاً" : "RECOMMENDED"}{" "}
                  </span>
                )}{" "}
                <div className="flex items-center justify-between mb-3">
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ background: `${planColor}15`, color: planColor }}
                    >
                      {" "}
                      {getPlanIcon(p.code)}{" "}
                    </div>{" "}
                    <div>
                      {" "}
                      <h3
                        className="font-bold text-base"
                        style={{ color: colors.text }}
                      >
                        {p.name}
                      </h3>{" "}
                      <p className="text-[10px]" style={{ color: colors.sub }}>
                        {" "}
                        {yearly
                          ? isAr
                            ? "سنوي"
                            : "Yearly"
                          : isAr
                            ? "شهري"
                            : "Monthly"}{" "}
                      </p>{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="text-right">
                    {" "}
                    <p
                      className="text-2xl font-bold"
                      style={{ color: colors.text }}
                    >
                      ${price}
                    </p>{" "}
                    <p className="text-[10px]" style={{ color: colors.sub }}>
                      {yearly ? (isAr ? "/سنة" : "/yr") : isAr ? "/شهر" : "/mo"}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
                {p.creditGrant > 0 && (
                  <div
                    className="mb-3 p-2 rounded-lg"
                    style={{
                      background: `${planColor}10`,
                      border: `1px solid ${planColor}30`,
                    }}
                  >
                    {" "}
                    <p
                      className="text-xs font-medium"
                      style={{ color: planColor }}
                    >
                      {" "}
                      {isAr
                        ? `💎 ${p.creditGrant}$ رصيد ${p.features.creditRenewal === "monthly" ? "شهرياً" : p.features.creditRenewal === "yearly" ? "سنوياً" : ""}`
                        : `💎 $${p.creditGrant} credit ${p.features.creditRenewal === "monthly" ? "monthly" : p.features.creditRenewal === "yearly" ? "yearly" : ""}`}{" "}
                    </p>{" "}
                  </div>
                )}{" "}
                <div
                  className="h-px mb-3"
                  style={{ background: colors.border }}
                />{" "}
                <ul className="space-y-1.5 min-h-[100px]">
                  {" "}
                  {features.slice(0, 5).map((f, i) => (
                    <li
                      key={i}
                      className="text-xs flex items-center gap-2"
                      style={{ color: colors.sub }}
                    >
                      {" "}
                      <svg
                        className="w-3.5 h-3.5 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={planColor}
                        strokeWidth="2.5"
                      >
                        <path d="M20 6L9 17l-5-5" />
                      </svg>{" "}
                      {f}{" "}
                    </li>
                  ))}{" "}
                </ul>{" "}
                <div
                  className="mt-4 h-9 rounded-xl flex items-center justify-center text-xs font-semibold transition-all"
                  style={{
                    background: isMax ? planColor : "transparent",
                    color: isMax ? "#fff" : planColor,
                    border: isMax ? "none" : `1px solid ${planColor}`,
                  }}
                >
                  {" "}
                  {isAr ? "اختر هذه الباقة" : "Choose Plan"}{" "}
                </div>{" "}
              </div>
            );
          })}{" "}
        </div>
      )}{" "}
    </div>
  );
}
