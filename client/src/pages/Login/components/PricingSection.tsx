import { Check } from "lucide-react";
import { ORANGE } from "../constants";
export const PricingSection = ({
  isAuthenticated,
  handleLogin,
  navigate,
}: any) => {
  return (
    <div className="py-24 px-6 relative" style={{ background: "#000" }}>
      {" "}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
        {" "}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          {" "}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 14px",
              borderRadius: 9999,
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 20,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.5)",
            }}
          >
            {" "}
            ✦ خطط الأسعار{" "}
          </div>{" "}
          <h2
            style={{
              fontSize: "clamp(30px, 4.5vw, 54px)",
              fontWeight: 900,
              color: "#fff",
              letterSpacing: "-2px",
              lineHeight: 1.05,
              margin: 0,
            }}
          >
            {" "}
            خطط تسعير واضحة
            <br />{" "}
            <span style={{ color: "rgba(255,255,255,0.3)" }}>
              تناسب نمو سيرفرك.
            </span>{" "}
          </h2>{" "}
        </div>{" "}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch max-w-5xl mx-auto">
          {" "}
          {/* Free */}{" "}
          <div
            style={{
              background: "#0C0C0E",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 24,
              padding: "40px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
            className="transition-all hover:border-white/10"
          >
            {" "}
            <div>
              {" "}
              <span className="text-xs font-semibold uppercase tracking-wider text-white/40 block mb-4">
                مجاني / Starter
              </span>{" "}
              <div className="flex items-baseline gap-1.5 mb-2">
                {" "}
                <span className="text-4xl font-extrabold text-white">
                  $0
                </span>{" "}
                <span className="text-xs text-white/40">/ شهرياً</span>{" "}
              </div>{" "}
              <p className="text-xs text-white/35 mb-8 leading-relaxed">
                كل ما تحتاجه لتجربة البوت وإدارة خادمك الأساسي.
              </p>{" "}
              <div className="h-px bg-white/5 mb-8" />{" "}
              <ul className="space-y-4 mb-8">
                {" "}
                {[
                  "استجابة ذكاء اصطناعي أساسية",
                  "سيرفر واحد كحد أقصى",
                  "لوحة تذاكر دعم واحدة",
                ].map((f, fi) => (
                  <li
                    key={fi}
                    className="flex items-center gap-3 text-xs text-white/60"
                  >
                    {" "}
                    <Check
                      className="w-3.5 h-3.5 text-green-500 flex-shrink-0"
                      strokeWidth={3}
                    />{" "}
                    <span>{f}</span>{" "}
                  </li>
                ))}{" "}
              </ul>{" "}
            </div>{" "}
            <button
              onClick={
                isAuthenticated() ? () => navigate("/dashboard") : handleLogin
              }
              style={{
                width: "100%",
                padding: "12px 24px",
                borderRadius: 9999,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.8)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              {" "}
              {isAuthenticated() ? "الخطة الحالية" : "ابدأ الآن مجاناً"}{" "}
            </button>{" "}
          </div>{" "}
          {/* Pro */}{" "}
          <div
            style={{
              background: "#0E0E12",
              border: "1px solid rgba(232,56,13,0.3)",
              borderRadius: 24,
              padding: "48px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              position: "relative",
              transform: "scale(1.02)",
              boxShadow: "0 10px 30px rgba(232,56,13,0.05)",
            }}
            className="z-10"
          >
            {" "}
            <div
              style={{
                position: "absolute",
                top: 16,
                left: 24,
                background: "rgba(232,56,13,0.15)",
                border: "1px solid rgba(232,56,13,0.25)",
                color: ORANGE,
                fontSize: 10,
                fontWeight: 700,
                padding: "3px 10px",
                borderRadius: 999,
              }}
            >
              الأكثر شعبية
            </div>{" "}
            <div>
              {" "}
              <span className="text-xs font-semibold uppercase tracking-wider text-white/50 block mb-4">
                شهري / Pro
              </span>{" "}
              <div className="flex items-baseline gap-1.5 mb-2">
                {" "}
                <span className="text-4xl font-extrabold text-white">
                  $7.00
                </span>{" "}
                <span className="text-xs text-white/40">/ شهرياً</span>{" "}
                <span className="text-xs text-white/30 line-through mr-1">
                  $10.00
                </span>{" "}
              </div>{" "}
              <p className="text-xs text-white/40 mb-8 leading-relaxed">
                مثالية للسيرفرات النشطة والمجتمعات الباحثة عن احترافية كاملة.
              </p>{" "}
              <div className="h-px bg-white/5 mb-8" />{" "}
              <ul className="space-y-4 mb-8">
                {" "}
                {[
                  "جميع وحدات الذكاء الاصطناعي PRO",
                  "دعم فني ذو أولوية فائقة",
                  "عدد 3 لوحات تذاكر دعم",
                  "إزالة العلامة التجارية المخصصة",
                ].map((f, fi) => (
                  <li
                    key={fi}
                    className="flex items-center gap-3 text-xs text-white/70"
                  >
                    {" "}
                    <Check
                      className="w-3.5 h-3.5 text-green-500 flex-shrink-0"
                      strokeWidth={3}
                    />{" "}
                    <span>{f}</span>{" "}
                  </li>
                ))}{" "}
              </ul>{" "}
            </div>{" "}
            <button
              onClick={
                isAuthenticated() ? () => navigate("/dashboard") : handleLogin
              }
              style={{
                width: "100%",
                padding: "12px 24px",
                borderRadius: 9999,
                background: "#fff",
                border: "none",
                color: "#000",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              {" "}
              اشترك الآن{" "}
            </button>{" "}
          </div>{" "}
          {/* Yearly */}{" "}
          <div
            style={{
              background: "#0C0C0E",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 24,
              padding: "40px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
            className="transition-all hover:border-white/10"
          >
            {" "}
            <div>
              {" "}
              <span className="text-xs font-semibold uppercase tracking-wider text-white/40 block mb-4">
                سنوي / Premium
              </span>{" "}
              <div className="flex items-baseline gap-1.5 mb-2">
                {" "}
                <span className="text-4xl font-extrabold text-white">
                  $70.00
                </span>{" "}
                <span className="text-xs text-white/40">/ سنوياً</span>{" "}
              </div>{" "}
              <p className="text-xs text-white/35 mb-8 leading-relaxed">
                للمجتمعات الكبرى التي تبحث عن أقصى درجات الثبات والوصول الدائم.
              </p>{" "}
              <div className="h-px bg-white/5 mb-8" />{" "}
              <ul className="space-y-4 mb-8">
                {" "}
                {[
                  "كل ما تشمله الخطة الشهرية PRO",
                  "حفظ كامل لسجل الرسائل دائم",
                  "وصول مبكر للميزات الحصرية",
                ].map((f, fi) => (
                  <li
                    key={fi}
                    className="flex items-center gap-3 text-xs text-white/60"
                  >
                    {" "}
                    <Check
                      className="w-3.5 h-3.5 text-green-500 flex-shrink-0"
                      strokeWidth={3}
                    />{" "}
                    <span>{f}</span>{" "}
                  </li>
                ))}{" "}
              </ul>{" "}
            </div>{" "}
            <button
              onClick={
                isAuthenticated() ? () => navigate("/dashboard") : handleLogin
              }
              style={{
                width: "100%",
                padding: "12px 24px",
                borderRadius: 9999,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.8)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              {" "}
              اشترك الآن{" "}
            </button>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
};
