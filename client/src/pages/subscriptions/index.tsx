import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { api, getApiErrorCode } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { PLANS, ERROR_MSGS, formatDate, daysLeft, type Step, type CreditsProps } from "./constants";
import { ServerSelect } from "./components/ServerSelect";
import { PayPalCheckout } from "./components/PayPalCheckout";

const EASE = [0.22, 1, 0.36, 1] as const;

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

export default function Credits({ agentData, lang }: CreditsProps) {
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();
  const session = getSession();

  const [step, setStep] = useState<Step>("plans");
  const [yearly, setYearly] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [guilds, setGuilds] = useState<any[]>([]);
  const [selectedGuildId, setSelectedGuildId] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [existingSub, setExistingSub] = useState<any>(null);
  const [freeTrial, setFreeTrial] = useState<any>(null);
  const [code, setCode] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [activatedSub, setActivatedSub] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState("");

  useEffect(() => {
    let stored: any[] = [];
    if (session?.token) {
      // Corrupt/ truncated cache must never blank the Membership page.
      try {
        const parsed = JSON.parse(localStorage.getItem(`guilds_cache_${session.token}`) || "[]");
        stored = Array.isArray(parsed) ? parsed : [];
      } catch {
        stored = [];
      }
    }
    setGuilds(stored);
    if (!stored.length && session?.token) {
      api.get("/guilds")
        .then(r => {
          const list = Array.isArray(r.data) ? r.data : [];
          setGuilds(list);
          localStorage.setItem(`guilds_cache_${session.token}`, JSON.stringify(list));
        }).catch(() => {});
    }
  }, []);

  const handlePickPlan = (plan: any) => {
    setSelectedPlan(plan);
    setStep("server");
    setSelectedGuildId("");
    setCheckError("");
    setExistingSub(null);
    setFreeTrial(null);
  };

  const handleCheckServer = async () => {
    if (!selectedGuildId) {
      setCheckError(isAr ? "اختر سيرفر أولاً" : "Please select a server");
      return;
    }
    setChecking(true);
    setCheckError("");
    setExistingSub(null);
    setFreeTrial(null);
    try {
      const [subRes, freeRes] = await Promise.allSettled([
        api.get(`/subscriptions/${selectedGuildId}`),
        api.get(`/free-trial/${selectedGuildId}`),
      ]);
      const sub = subRes.status === "fulfilled" ? subRes.value.data?.subscription : null;
      const trial = freeRes.status === "fulfilled" ? freeRes.value.data?.trial : null;
      if (trial) setFreeTrial(trial);
      if (sub) {
        setExistingSub(sub);
        setCheckError(isAr ? "هذا السيرفر لديه اشتراك فعال مسبقاً" : "This server already has an active subscription");
      } else {
        setStep("pay");
      }
    } catch {
      setStep("pay");
    } finally {
      setChecking(false);
    }
  };

  const handleRedeem = async () => {
    if (!code.trim()) {
      setCodeError(isAr ? "أدخل الكود" : "Enter a code");
      return;
    }
    setCodeLoading(true);
    setCodeError("");
    const guild = guilds.find(g => g.id === selectedGuildId);
    const trimmedCode = code.trim().toUpperCase();
    try {
      const isTrlCode = trimmedCode.startsWith("TRL-");
      if (isTrlCode) {
        try {
          const freeCheck = await api.get(`/free-trial/code/${trimmedCode}`);
          const trialEntry = freeCheck.data?.trial;
          if (trialEntry && trialEntry.activated) {
            setCodeError(isAr ? "أخذت رمز هذه الفترة التجريبية سابقاً وتم تفعيله مسبقاً" : "This trial code has already been redeemed previously");
            setCodeLoading(false);
            return;
          }
          if (trialEntry && trialEntry.guildId !== selectedGuildId) {
            setCodeError(isAr ? "هذا الكود التجريبي مخصص لسيرفر مختلف" : "This trial code is for a different server");
            setCodeLoading(false);
            return;
          }
        } catch {}
      }
      const res = await api.post("/subscriptions/redeem", {
        code: trimmedCode,
        guildId: selectedGuildId,
        guildName: guild?.name || selectedGuildId,
      });
      setActivatedSub(res.data.subscription);
      setStep("success");
    } catch (err) {
      const e = getApiErrorCode(err);
      const msgs = ERROR_MSGS[e];
      setCodeError(msgs?.[isAr ? "ar" : "en"] || (isAr ? "حدث خطأ" : "Something went wrong"));
    } finally {
      setCodeLoading(false);
    }
  };

  const handleActivateTrial = async () => {
    if (!selectedGuildId) {
      setCheckError(isAr ? "اختر سيرفر أولاً" : "Please select a server");
      return;
    }
    setTrialLoading(true);
    setTrialError("");
    const guild = guilds.find(g => g.id === selectedGuildId);
    try {
      const res = await api.post(
        `/free-trial/${selectedGuildId}/activate`,
        { guildName: guild?.name || selectedGuildId }
      );
      setActivatedSub(res.data.subscription);
      setStep("success");
    } catch (err) {
      const e = getApiErrorCode(err);
      const map: Record<string, { ar: string; en: string }> = {
        trial_used: { ar: "هذا السيرفر استخدم الفترة التجريبية المجانية سابقاً", en: "This server already used its free trial" },
        already_subscribed: { ar: "هذا السيرفر لديه اشتراك فعال مسبقاً", en: "This server already has an active subscription" },
      };
      setTrialError(map[e]?.[isAr ? "ar" : "en"] || (isAr ? "تعذّر تفعيل الفترة التجريبية" : "Could not activate the free trial"));
    } finally {
      setTrialLoading(false);
    }
  };

  const selectedGuild = guilds.find(g => g.id === selectedGuildId);

  const breadcrumb = () => {
    const crumbs: { label: string; onClick?: () => void }[] = [
      { label: isAr ? "الاشتراكات" : "Membership", onClick: step !== "plans" ? () => setStep("plans") : undefined },
    ];
    if (step === "server" || step === "pay" || step === "redeem" || step === "success")
      crumbs.push({ label: isAr ? "السيرفر" : "Server", onClick: step === "redeem" || step === "pay" ? () => setStep("server") : undefined });
    if (step === "pay")
      crumbs.push({ label: isAr ? "الدفع" : "Payment" });
    if (step === "redeem")
      crumbs.push({ label: isAr ? "الكود" : "Code" });
    if (step === "success")
      crumbs.push({ label: isAr ? "تم" : "Done" });
    return crumbs;
  };

  const stepIndex = ["plans", "server", "pay", "success"].indexOf(step);

  // Monochrome palette derived from the reference
  const ink = isDark ? "#f5f5f7" : "#1d1d1f";           // primary text / solid buttons
  const inkSoft = isDark ? "#a1a1a6" : "#6e6e73";        // secondary text
  const surface = isDark ? "#1c1c1e" : "#ffffff";        // cards
  const surfaceDim = isDark ? "#2c2c2e" : "#f5f5f7";     // page bg / inactive track
  const hairline = isDark ? "#3a3a3c" : "#d2d2d7";       // borders

  return (
    <div className="max-w-xl mx-auto px-4 pt-2 pb-8" dir={isAr ? "rtl" : "ltr"}>
      {/* ── Breadcrumb ── */}
      <div className="flex items-center gap-2 text-xs mb-2" style={{ color: inkSoft }}>
        {breadcrumb().map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span className="opacity-50">/</span>}
            {c.onClick ? (
              <button onClick={c.onClick} className="hover:underline cursor-pointer">{c.label}</button>
            ) : (
              <span>{c.label}</span>
            )}
          </span>
        ))}
      </div>

      {/* ── Step progress ── */}
      {step !== "redeem" && step !== "plans" && (
        <div className="flex items-center gap-1.5 mb-8">
          {[isAr ? "الباقة" : "Plan", isAr ? "السيرفر" : "Server", isAr ? "الدفع" : "Pay", isAr ? "تم" : "Done"].map((label, i) => (
            <div key={label} className="flex-1 relative">
              {/* track */}
              <div className="h-[3px] rounded-full overflow-hidden" style={{ background: isDark ? "#2c2c2e" : "#e8e8ed" }}>
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: ink }}
                  initial={false}
                  animate={{ width: stepIndex >= i ? "100%" : "0%" }}
                  transition={{ duration: 0.8, ease: EASE }}
                />
              </div>
              {/* label — pill highlight slides between steps */}
              <div className="relative mt-2 flex">
                <motion.p
                  className="absolute px-2.5 py-1 rounded-full text-[9px] font-medium tracking-wide whitespace-nowrap"
                  initial={false}
                  animate={{
                    opacity: stepIndex === i ? 1 : 0,
                  }}
                  transition={{ duration: 0.5, ease: EASE }}
                  style={{
                    background: surfaceDim,
                    color: ink,
                    border: `1px solid ${hairline}`,
                    [isAr ? "right" : "left"]: 0,
                    zIndex: 1,
                  }}
                >
                  {label}
                </motion.p>
                <motion.p
                  className="text-[9px] font-medium tracking-wide px-2.5"
                  initial={false}
                  animate={{ opacity: stepIndex === i ? 0 : 1 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  style={{ color: stepIndex >= i ? ink : inkSoft, visibility: stepIndex === i ? "hidden" : "visible" }}
                >
                  {label}
                </motion.p>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === "plans" && (
          <motion.div key="plans" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3, ease: EASE }} className="space-y-10">

            {/* ── Heading ── */}
            <div className="text-center pt-2">
              <motion.h1
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="text-[28px] font-semibold tracking-tight"
                style={{ color: ink }}
              >
                {isAr ? "اختر باقتك" : "Choose your plan"}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1, duration: 0.4 }}
                className="text-[15px] mt-2"
                style={{ color: inkSoft }}
              >
                {isAr ? "اشترك واستمتع بكل المميزات. ألغِ في أي وقت." : "Subscribe and unlock all features. Cancel anytime."}
              </motion.p>
            </div>

            {/* ── Billing cycle segmented control (Apple style) ── */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.12, duration: 0.35, ease: EASE }}
              className="flex justify-center"
            >
              <div
                className="relative flex rounded-full p-1"
                style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}
              >
                {[
                  { key: false, label: isAr ? "شهري" : "Monthly" },
                  { key: true, label: isAr ? "سنوي" : "Yearly" },
                ].map(opt => {
                  const active = yearly === opt.key;
                  return (
                    <button
                      key={String(opt.key)}
                      onClick={() => setYearly(opt.key)}
                      className="relative px-7 py-2 rounded-full text-[13px] font-medium z-10"
                      style={{
                        color: active ? surface : ink,
                        background: active ? ink : "transparent",
                        transition: "color 0.25s ease, background 0.25s ease",
                      }}
                    >
                      {opt.label}
                      {opt.key && !active && (
                        <span className="absolute -top-2 -end-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                          style={{ background: ink, color: surface }}>
                          -20%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {/* ── Plan cards ── */}
            <div className="grid gap-4 sm:grid-cols-2">
              {PLANS.map((p, i) => {
                const price = yearly ? p.yearlyPrice : p.monthlyPrice;
                const isMax = p.id === "max";
                return (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.09, duration: 0.4, ease: EASE }}
                    whileHover={{ y: -4, transition: { duration: 0.2, ease: EASE } }}
                    onClick={() => handlePickPlan({ ...p, price })}
                    className="group relative p-7 rounded-3xl cursor-pointer"
                    style={{
                      background: surface,
                      border: `1px solid ${hairline}`,
                      boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                    }}
                  >
                    {isMax && (
                      <span
                        className="absolute top-6 end-6 text-[10px] font-semibold px-2.5 py-1 rounded-full"
                        style={{ background: ink, color: surface }}
                      >
                        {isAr ? "الأكثر تميزاً" : "POPULAR"}
                      </span>
                    )}

                    <h3 className="text-[13px] font-semibold tracking-[0.08em] uppercase" style={{ color: inkSoft }}>
                      {isAr ? p.nameAr : p.name}
                    </h3>

                    {/* Price */}
                    <div className="flex items-end gap-1.5 mt-2 mb-6">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={`${p.id}-${yearly}`}
                          initial={{ y: 14, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: -14, opacity: 0 }}
                          transition={{ duration: 0.28, ease: EASE }}
                          className="text-[44px] leading-none font-semibold"
                          style={{ color: ink, fontVariantNumeric: "tabular-nums" }}
                        >
                          ${price}
                        </motion.span>
                      </AnimatePresence>
                      <span className="text-[13px] pb-1.5 font-medium" style={{ color: inkSoft }}>
                        {yearly ? (isAr ? "/السنة" : "/yr") : (isAr ? "/الشهر" : "/mo")}
                      </span>
                      {yearly && (
                        <span className="text-[11px] pb-1.5 line-through" style={{ color: inkSoft }}>
                          ${p.monthlyPrice * 12}
                        </span>
                      )}
                    </div>

                    {/* Features */}
                    <ul className="space-y-3">
                      {(isAr ? p.featuresAr : p.features).map((f, fi) => (
                        <motion.li
                          key={fi}
                          initial={{ opacity: 0, x: isAr ? 6 : -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.25 + i * 0.05 + fi * 0.05, duration: 0.3 }}
                          className="text-[13px] flex items-start gap-2.5"
                          style={{ color: ink }}
                        >
                          <svg className="w-[15px] h-[15px] mt-[2px] shrink-0" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="2.5"><path d="M20 6L9 17l-5-5" /></svg>
                          {f}
                        </motion.li>
                      ))}
                    </ul>

                    {/* CTA */}
                    <div
                      className="mt-7 h-10 rounded-full flex items-center justify-center text-[13px] font-semibold"
                      style={{
                        background: isMax ? ink : "transparent",
                        color: isMax ? surface : ink,
                        border: isMax ? "none" : `1.5px solid ${ink}`,
                        transition: "transform 0.15s ease",
                      }}
                    >
                      {isAr ? "اختر الباقة" : "Select"}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* ── Footnote ── */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-center text-[12px]"
              style={{ color: inkSoft }}
            >
              {isAr ? "الدفع آمن عبر PayPal — تفعيل فوري بعد الاشتراك" : "Secure PayPal checkout — instant activation"}
            </motion.p>
          </motion.div>
        )}

        {step === "server" && (
          <motion.div key="server" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3, ease: EASE }} className="space-y-5">
            <div className="p-7 rounded-3xl" style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <p className="text-[17px] font-semibold mb-1" style={{ color: ink }}>{isAr ? "اختر السيرفر" : "Pick your server"}</p>
              <p className="text-[13px] mb-5" style={{ color: inkSoft }}>
                {isAr ? "السيرفر اللي تبي تفعّل الباقة عليه" : "The server the plan will be activated on"}
              </p>

              <ServerSelect
                guilds={guilds}
                selectedGuildId={selectedGuildId}
                onChange={(id) => { setSelectedGuildId(id); setCheckError(""); setExistingSub(null); setOpen(false); }}
                open={open}
                onToggle={setOpen}
                isAr={isAr}
              />

              {freeTrial && !existingSub && (
                <div className="mt-3 p-3 rounded-xl text-xs"
                  style={{ background: isDark ? "rgba(234,179,8,0.1)" : "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.25)", color: "#A68B00" }}>
                  {isAr ? `استخدمت فترة مجانية سابقاً: ${freeTrial.code}` : `Used free trial: ${freeTrial.code}`}
                </div>
              )}

              {checkError && (
                <div className="mt-3 space-y-3">
                  <p className="text-xs" style={{ color: "#ff3b30" }}>{checkError}</p>
                  {existingSub && (
                    <div className="p-4 rounded-2xl" style={{ background: surfaceDim, border: `1px solid ${hairline}` }}>
                      {[
                        { label: isAr ? "الخطة" : "Plan", value: existingSub.plan === "monthly" ? (isAr ? "شهري" : "Monthly") : existingSub.plan === "3days" ? (isAr ? "تجريبي" : "Trial") : (isAr ? "سنوي" : "Yearly") },
                        { label: isAr ? "ينتهي" : "Expires", value: formatDate(existingSub.expiresAt, isAr) },
                        { label: isAr ? "متبقي" : "Left", value: `${daysLeft(existingSub.expiresAt)} ${isAr ? "يوم" : "days"}` },
                      ].map(r => (
                        <div key={r.label} className="flex justify-between text-xs py-1">
                          <span style={{ color: inkSoft }}>{r.label}</span>
                          <span style={{ color: ink }}>{r.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <motion.button
                onClick={handleCheckServer}
                disabled={!selectedGuildId || checking}
                whileTap={{ scale: 0.98 }}
                className="w-full mt-5 h-12 rounded-full text-[14px] font-semibold transition-all disabled:opacity-35"
                style={{ background: ink, color: surface }}
              >
                {checking ? "..." : (isAr ? "متابعة" : "Continue")}
              </motion.button>

              {selectedGuildId && !existingSub && !freeTrial && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ delay: 0.12 }} className="mt-3 overflow-hidden">
                  <button onClick={handleActivateTrial} disabled={trialLoading}
                    className="w-full h-12 rounded-full text-[13px] font-medium disabled:opacity-35"
                    style={{ color: ink, border: `1.5px dashed ${hairline}` }}>
                    {trialLoading ? "..." : (isAr ? "🎁 تجربة PRO مجاناً 3 أيام" : "🎁 3-day PRO free trial")}
                  </button>
                  {trialError && <p className="text-xs mt-2 text-center" style={{ color: "#ff3b30" }}>{trialError}</p>}
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {step === "pay" && (
          <motion.div key="pay" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3, ease: EASE }} className="space-y-4">
            {/* ── Order summary ── */}
            <div className="p-6 rounded-3xl" style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <div className="flex items-center gap-3.5">
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold" style={{ color: ink }}>
                    {isAr ? selectedPlan?.nameAr : selectedPlan?.name}
                  </p>
                  <p className="text-[12px] truncate mt-0.5" style={{ color: inkSoft }}>{selectedGuild?.name}</p>
                </div>
                <div className="text-end">
                  <p className="text-[22px] font-semibold" style={{ color: ink }}>${selectedPlan?.price}</p>
                  <p className="text-[10px]" style={{ color: inkSoft }}>{yearly ? (isAr ? "السنة" : "/yr") : (isAr ? "الشهر" : "/mo")}</p>
                </div>
              </div>

              {/* ── Duration selector (monthly / yearly) ── */}
              <div
                className="relative flex rounded-full p-1 mt-5"
                style={{ background: surfaceDim, border: `1px solid ${hairline}` }}
              >
                {[
                  { key: false, label: isAr ? "شهري" : "Monthly" },
                  { key: true, label: isAr ? "سنوي (-20%)" : "Yearly (-20%)" },
                ].map(opt => {
                  const active = yearly === opt.key;
                  return (
                    <button
                      key={String(opt.key)}
                      onClick={() => {
                        setYearly(opt.key);
                        if (selectedPlan) {
                          const meta = PLANS.find(p => p.id === selectedPlan.id);
                          if (meta) {
                            setSelectedPlan({ ...meta, price: opt.key ? meta.yearlyPrice : meta.monthlyPrice });
                          }
                        }
                      }}
                      className="relative flex-1 px-4 py-2 rounded-full text-[13px] font-medium z-10"
                      style={{
                        color: active ? surface : inkSoft,
                        background: active ? ink : "transparent",
                        transition: "color 0.25s ease, background 0.25s ease",
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── PayPal ── */}
            <div className="p-6 rounded-3xl" style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[15px] font-semibold" style={{ color: ink }}>{isAr ? "طريقة الدفع" : "Payment method"}</p>
                <div className="flex items-center gap-1.5 text-[10px] font-medium px-2 py-1 rounded-full"
                  style={{ background: surfaceDim, color: inkSoft }}>
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                  {isAr ? "آمن" : "Secure"}
                </div>
              </div>
              <p className="text-[12px] mb-4" style={{ color: inkSoft }}>
                {isAr ? "اشترك بأمان ويتجدد تلقائياً كل فترة. يمكنك الإلغاء في أي وقت." : "Subscribe securely — renews automatically. Cancel anytime."}
              </p>
              {selectedGuildId && selectedPlan && (
                <PayPalCheckout
                  plan={selectedPlan.id}
                  yearly={yearly}
                  guildId={selectedGuildId}
                  guildName={selectedGuild?.name || selectedGuildId}
                  isAr={isAr}
                  onSuccess={(sub) => { setActivatedSub(sub); setStep("success"); }}
                />
              )}

              {/* ── Divider ── */}
              <div className="flex items-center gap-3 mt-6 mb-5">
                <div className="flex-1 h-px" style={{ background: hairline }} />
                <span className="text-[11px]" style={{ color: inkSoft }}>{isAr ? "أو استخدم كوداً" : "or use a code"}</span>
                <div className="flex-1 h-px" style={{ background: hairline }} />
              </div>

              {/* ── Code entry (inside payment card) ── */}
              <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
                onKeyDown={e => e.key === "Enter" && code.trim() && handleRedeem()}
                placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
                className="h-[46px] rounded-full text-center text-[14px] font-mono tracking-[0.18em] uppercase"
                style={{ borderColor: codeError ? "#ff3b30" : hairline, background: surfaceDim, color: ink }} />

              {codeError && (
                <motion.p initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-xs" style={{ color: "#ff3b30" }}>
                  {codeError}
                </motion.p>
              )}

              <motion.button onClick={handleRedeem} disabled={codeLoading || !code.trim()}
                whileTap={{ scale: 0.98 }}
                className="w-full mt-3 h-[44px] rounded-full text-[13px] font-semibold disabled:opacity-35"
                style={{ border: `1.5px solid ${ink}`, background: "transparent", color: ink }}>
                {codeLoading ? "..." : (isAr ? "تفعيل الكود" : "Activate Code")}
              </motion.button>
            </div>
          </motion.div>
        )}

        {step === "redeem" && (
          <motion.div key="redeem" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3, ease: EASE }} className="space-y-4">
            <div className="p-7 rounded-3xl" style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <p className="text-[15px] font-semibold mb-1" style={{ color: ink }}>{isAr ? "كود الاشتراك" : "Subscription Code"}</p>
              <p className="text-[12px] mb-4" style={{ color: inkSoft }}>{isAr ? "أدخل الكود اللي حصلت عليه" : "Enter the code you received"}</p>
              <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
                onKeyDown={e => e.key === "Enter" && handleRedeem()}
                placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
                className="h-12 rounded-full text-sm font-mono tracking-widest"
                style={{ borderColor: hairline, background: surfaceDim, color: ink }} />
              {codeError && <p className="text-xs mt-2" style={{ color: "#ff3b30" }}>{codeError}</p>}
              <button onClick={handleRedeem} disabled={codeLoading || !code.trim()}
                className="w-full mt-4 h-12 rounded-full text-[14px] font-semibold disabled:opacity-35"
                style={{ background: ink, color: surface }}>
                {codeLoading ? "..." : (isAr ? "تفعيل" : "Activate")}
              </button>
            </div>
          </motion.div>
        )}

        {step === "success" && activatedSub && (
          <motion.div key="success" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3, ease: EASE }} className="space-y-4">
            <div className="p-8 rounded-3xl text-center" style={{ background: surface, border: `1px solid ${hairline}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20 }}
                className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-5"
                style={{ background: ink, color: surface }}
              >
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg>
              </motion.div>

              <h2 className="text-[20px] font-semibold mb-1" style={{ color: ink }}>{isAr ? "تم التفعيل!" : "Activated!"}</h2>
              <p className="text-[13px] mb-6" style={{ color: inkSoft }}>
                {isAr ? "سيرفرك الآن جاهز بكل المميزات" : "Your server is now fully unlocked"}
              </p>

              <div className="space-y-2.5 text-[13px] text-left mb-6">
                {[
                  { label: isAr ? "السيرفر" : "Server", value: activatedSub.guildName },
                  { label: isAr ? "الكود" : "Code", value: activatedSub.code },
                  { label: isAr ? "تاريخ التفعيل" : "Activated", value: formatDate(activatedSub.activatedAt, isAr) },
                  { label: isAr ? "ينتهي" : "Expires", value: formatDate(activatedSub.expiresAt, isAr) },
                ].map((r, i) => (
                  <motion.div
                    key={r.label}
                    initial={{ opacity: 0, x: isAr ? 8 : -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.07 }}
                    className="flex justify-between"
                  >
                    <span style={{ color: inkSoft }}>{r.label}</span>
                    <span className="font-semibold" style={{ color: ink }}>{r.value}</span>
                  </motion.div>
                ))}
              </div>

              <div className="flex justify-between text-[11px] mb-1.5">
                <span style={{ color: inkSoft }}>{isAr ? "متبقي" : "Time left"}</span>
                <span className="font-semibold" style={{ color: ink }}>{daysLeft(activatedSub.expiresAt)} {isAr ? "يوم" : "days"}</span>
              </div>
              <div className="h-[5px] rounded-full overflow-hidden" style={{ background: surfaceDim }}>
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: ink }}
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
                />
              </div>
            </div>

            <button onClick={() => { setStep("plans"); setSelectedPlan(null); setCode(""); setActivatedSub(null); }}
              className="w-full h-11 rounded-full text-[13px] font-medium"
              style={{ border: `1px solid ${hairline}`, color: inkSoft, background: surface }}>
              {isAr ? "رجوع للباقات" : "Back to plans"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
