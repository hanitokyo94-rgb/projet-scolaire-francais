import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import axios from "axios";
import { useAppTheme } from "@/lib/use-app-theme";
import { PLANS, ERROR_MSGS, formatDate, daysLeft, type Step, type CreditsProps } from "./constants";
import { ServerSelect } from "./components/ServerSelect";
import { PayPalCheckout } from "./components/PayPalCheckout";

export default function Credits({ agentData, lang }: CreditsProps) {
  const isAr = lang === "ar";
  const { colors } = useAppTheme();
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
    const stored = session?.token
      ? JSON.parse(localStorage.getItem(`guilds_cache_${session.token}`) || "[]")
      : [];
    setGuilds(stored);
    if (!stored.length && session?.token) {
      axios.get("/api/guilds", { headers: { Authorization: `Bearer ${session.token}` } })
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
      const headers = { Authorization: `Bearer ${session?.token}` };
      const [subRes, freeRes] = await Promise.allSettled([
        axios.get(`/api/subscriptions/${selectedGuildId}`, { headers }),
        axios.get(`/api/free-trial/${selectedGuildId}`, { headers }),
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
          const freeCheck = await axios.get(`/api/free-trial/code/${trimmedCode}`, {
            headers: { Authorization: `Bearer ${session?.token}` }
          });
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
      const res = await axios.post("/api/subscriptions/redeem", {
        code: trimmedCode,
        guildId: selectedGuildId,
        guildName: guild?.name || selectedGuildId,
      }, { headers: { Authorization: `Bearer ${session?.token}` } });
      setActivatedSub(res.data.subscription);
      setStep("success");
    } catch (err: any) {
      const e = err?.response?.data?.error;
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
      const res = await axios.post(
        `/api/free-trial/${selectedGuildId}/activate`,
        { guildName: guild?.name || selectedGuildId },
        { headers: { Authorization: `Bearer ${session?.token}` } }
      );
      setActivatedSub(res.data.subscription);
      setStep("success");
    } catch (err: any) {
      const e = err?.response?.data?.error;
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

  return (
    <div className="max-w-lg mx-auto px-4 py-8" dir={isAr ? "rtl" : "ltr"}>
      <div className="flex items-center gap-2 text-xs mb-6" style={{ color: colors.sub }}>
        {breadcrumb().map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span>/</span>}
            {c.onClick ? (
              <button onClick={c.onClick} className="hover:underline">{c.label}</button>
            ) : (
              <span>{c.label}</span>
            )}
          </span>
        ))}
      </div>

      {step === "plans" && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: colors.text }}>
              {isAr ? "اختر باقتك" : "Choose your plan"}
            </h1>
            <p className="text-sm mt-1" style={{ color: colors.sub }}>
              {isAr ? "اشترك واستمتع بكل المميزات" : "Subscribe and unlock all features"}
            </p>
          </div>

          <div className="flex rounded-lg p-0.5 w-fit" style={{ background: colors.muted || "var(--muted)" }}>
            <button onClick={() => setYearly(false)} className="px-4 py-1.5 rounded-md text-xs font-medium transition-all"
              style={{ background: !yearly ? colors.card : "transparent", color: !yearly ? colors.text : colors.sub, boxShadow: !yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none" }}>
              {isAr ? "شهري" : "Monthly"}
            </button>
            <button onClick={() => setYearly(true)} className="px-4 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5"
              style={{ background: yearly ? colors.card : "transparent", color: yearly ? colors.text : colors.sub, boxShadow: yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none" }}>
              {isAr ? "سنوي" : "Yearly"}
              <span className="text-[9px] px-1 rounded" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>-20%</span>
            </button>
          </div>

          <div className="grid gap-3">
            {PLANS.map(p => {
              const price = yearly ? p.yearlyPrice : p.monthlyPrice;
              const isMax = p.id === "max";
              return (
                <div key={p.id} onClick={() => handlePickPlan({ ...p, price })}
                  className="group relative p-5 rounded-2xl border cursor-pointer transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                  style={{ borderColor: isMax ? "var(--primary)" : colors.border, background: colors.card, borderWidth: isMax ? 2 : 1 }}>
                  {isMax && (
                    <span className="absolute -top-2.5 end-4 text-[10px] font-bold px-2.5 py-0.5 rounded-full" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                      {isAr ? "الأكثر تميزاً" : "RECOMMENDED"}
                    </span>
                  )}
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-base" style={{ color: colors.text }}>{isAr ? p.nameAr : p.name}</h3>
                      <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? (yearly ? p.descYearly.ar : p.desc.ar) : (yearly ? p.descYearly.en : p.desc.en)}</p>
                    </div>
                    <div className="text-right overflow-hidden">
                      <p className="text-2xl font-bold" style={{ color: colors.text }} key={`price-${p.id}-${yearly}`}>${price}</p>
                      <p className="text-[10px]" style={{ color: colors.sub }}>{yearly ? (isAr ? "السنة" : "/yr") : (isAr ? "الشهر" : "/mo")}</p>
                    </div>
                  </div>
                  <div className="h-px mb-3" style={{ background: colors.border }} />
                  <ul className="space-y-1.5">
                    {(isAr ? p.featuresAr : p.features).map((f, i) => (
                      <li key={i} className="text-xs flex items-center gap-2" style={{ color: colors.sub }}>
                        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 h-9 rounded-xl flex items-center justify-center text-xs font-semibold transition-all" style={{ background: isMax ? "var(--primary)" : "transparent", color: isMax ? "var(--primary-foreground)" : "var(--primary)", border: isMax ? "none" : "1px solid var(--primary)" }}>
                    {isAr ? "اختر هذه الباقة" : "Choose Plan"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === "server" && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <p className="text-sm font-medium mb-1" style={{ color: colors.text }}>{isAr ? "السيرفر" : "Server"}</p>
            <p className="text-xs mb-4" style={{ color: colors.sub }}>{isAr ? "اختر السيرفر اللي تبي تفعّل عليه" : "Choose the server to activate"}</p>

            <ServerSelect
              guilds={guilds}
              selectedGuildId={selectedGuildId}
              onChange={(id) => { setSelectedGuildId(id); setCheckError(""); setExistingSub(null); setOpen(false); }}
              open={open}
              onToggle={setOpen}
              isAr={isAr}
            />

            {freeTrial && !existingSub && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.2)", color: "#A68B00" }}>
                {isAr ? `⚠️ استخدمت فترة مجانية سابقاً: ${freeTrial.code}` : `⚠️ Used free trial: ${freeTrial.code}`}
              </div>
            )}

            {checkError && (
              <div className="mt-3 space-y-3">
                <p className="text-xs" style={{ color: "var(--destructive)" }}>{checkError}</p>
                {existingSub && (
                  <div className="p-3 rounded-lg border" style={{ background: colors.bg, borderColor: colors.border }}>
                    {[
                      { label: isAr ? "الخطة" : "Plan", value: existingSub.plan === "monthly" ? (isAr ? "شهري" : "Monthly") : existingSub.plan === "3days" ? (isAr ? "تجريبي" : "Trial") : (isAr ? "سنوي" : "Yearly") },
                      { label: isAr ? "ينتهي" : "Expires", value: formatDate(existingSub.expiresAt, isAr) },
                      { label: isAr ? "متبقي" : "Left", value: `${daysLeft(existingSub.expiresAt)} ${isAr ? "يوم" : "days"}` },
                    ].map(r => (
                      <div key={r.label} className="flex justify-between text-xs py-1">
                        <span style={{ color: colors.sub }}>{r.label}</span>
                        <span style={{ color: colors.text }}>{r.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button onClick={handleCheckServer} disabled={!selectedGuildId || checking}
              className="w-full mt-4 h-11 rounded-xl text-sm font-medium transition-all disabled:opacity-40"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
              {checking ? (isAr ? "...جاري" : "Checking...") : (isAr ? "متابعة" : "Continue")}
            </button>

            {selectedGuildId && !existingSub && !freeTrial && (
              <div className="mt-3">
                <button onClick={handleActivateTrial} disabled={trialLoading}
                  className="w-full h-11 rounded-xl text-sm font-medium transition-all disabled:opacity-40"
                  style={{ background: "transparent", color: "var(--primary)", border: "1px dashed var(--primary)" }}>
                  {trialLoading
                    ? (isAr ? "...جاري التفعيل" : "Activating...")
                    : (isAr ? "🎁 فعّل تجربة PRO مجاناً 3 أيام" : "🎁 Activate 3-day PRO free trial")}
                </button>
                {trialError && (
                  <p className="text-xs mt-2 text-center" style={{ color: "var(--destructive)" }}>{trialError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {step === "pay" && (
        <div className="space-y-3">
          {/* Order summary */}
          <div className="p-5 rounded-2xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z"/></svg>
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? selectedPlan?.nameAr : selectedPlan?.name}</p>
                <p className="text-xs" style={{ color: colors.sub }}>{selectedGuild?.name}</p>
              </div>
              <div className="ms-auto text-right">
                <p className="text-lg font-bold" style={{ color: colors.text }}>${selectedPlan?.price}</p>
                <p className="text-[10px]" style={{ color: colors.sub }}>{yearly ? (isAr ? "سنوي" : "/yr") : (isAr ? "شهري" : "/mo")}</p>
              </div>
            </div>
          </div>

          {/* PayPal — primary payment method with auto-renewal */}
          <div className="p-5 rounded-2xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <div className="flex items-center gap-2 mb-1">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M6 9V7a4 4 0 0 1 4-4h4a4 4 0 0 1 0 8h-3l-1 6H6l1-4"/><path d="M5 13l-1 6"/></svg>
              <p className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "الدفع عبر PayPal" : "Pay with PayPal"}</p>
            </div>
            <p className="text-xs mb-4" style={{ color: colors.sub }}>
              {isAr ? "اشترك بأمان ويتجدد تلقائياً كل فترة. يمكنك الإلغاء في أي وقت." : "Subscribe securely — renews automatically each cycle. Cancel anytime."}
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
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 py-1">
            <div className="flex-1 h-px" style={{ background: colors.border }} />
            <span className="text-[11px]" style={{ color: colors.sub }}>{isAr ? "أو استخدم كوداً" : "or use a code"}</span>
            <div className="flex-1 h-px" style={{ background: colors.border }} />
          </div>

          {/* Subscription code entry */}
          <div className="p-5 rounded-2xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <div className="flex items-center gap-2 mb-1">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <p className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "كود الاشتراك" : "Subscription Code"}</p>
            </div>
            <p className="text-xs mb-4" style={{ color: colors.sub }}>{isAr ? "أدخل كود التفعيل الذي حصلت عليه لتفعيل اشتراكك فوراً." : "Enter your activation code to unlock your subscription instantly."}</p>

            <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
              onKeyDown={e => e.key === "Enter" && code.trim() && handleRedeem()}
              placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
              className="h-12 rounded-xl text-center text-base font-mono tracking-[0.2em] uppercase"
              style={{ borderColor: codeError ? "var(--destructive)" : colors.border, background: colors.bg }} />

            {codeError && (
              <div className="flex items-center gap-1.5 mt-2">
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="var(--destructive)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <p className="text-xs" style={{ color: "var(--destructive)" }}>{codeError}</p>
              </div>
            )}

            <button onClick={handleRedeem} disabled={codeLoading || !code.trim()}
              className="w-full mt-4 h-12 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 active:scale-[0.99]"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
              {codeLoading ? (isAr ? "...جاري التفعيل" : "Activating...") : (isAr ? "تفعيل الكود" : "Activate Code")}
            </button>
          </div>
        </div>
      )}

      {step === "redeem" && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <p className="text-sm font-medium mb-1" style={{ color: colors.text }}>{isAr ? "كود الاشتراك" : "Subscription Code"}</p>
            <p className="text-xs mb-4" style={{ color: colors.sub }}>{isAr ? "أدخل الكود اللي حصلت عليه" : "Enter the code you received"}</p>
            <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
              onKeyDown={e => e.key === "Enter" && handleRedeem()}
              placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
              className="h-12 rounded-xl text-sm font-mono tracking-widest" style={{ borderColor: colors.border, background: colors.bg }} />
            {codeError && <p className="text-xs mt-2" style={{ color: "var(--destructive)" }}>{codeError}</p>}
            <button onClick={handleRedeem} disabled={codeLoading || !code.trim()}
              className="w-full mt-4 h-11 rounded-xl text-sm font-medium disabled:opacity-40"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
              {codeLoading ? (isAr ? "...جاري" : "Activating...") : (isAr ? "تفعيل" : "Activate")}
            </button>
          </div>
        </div>
      )}

      {step === "success" && activatedSub && (
        <div className="space-y-4">
          <div className="p-6 rounded-xl border text-center" style={{ background: colors.card, borderColor: colors.border }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <h2 className="text-lg font-semibold mb-1" style={{ color: colors.text }}>{isAr ? "تم التفعيل!" : "Activated!"}</h2>
            <p className="text-sm mb-4" style={{ color: colors.sub }}>{isAr ? "سيرفرك الآن على خطة PRO" : "Server upgraded to PRO"}</p>
            <div className="h-px mb-4" style={{ background: colors.border }} />
            <div className="space-y-2 text-sm text-left">
              {[
                { label: isAr ? "السيرفر" : "Server", value: activatedSub.guildName },
                { label: isAr ? "الكود" : "Code", value: activatedSub.code },
                { label: isAr ? "تاريخ التفعيل" : "Activated", value: formatDate(activatedSub.activatedAt, isAr) },
                { label: isAr ? "ينتهي" : "Expires", value: formatDate(activatedSub.expiresAt, isAr) },
              ].map(r => (
                <div key={r.label} className="flex justify-between">
                  <span style={{ color: colors.sub }}>{r.label}</span>
                  <span style={{ color: colors.text }}>{r.value}</span>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-xs mb-1" style={{ color: colors.sub }}>
                <span>{isAr ? "متبقي" : "Left"}</span>
                <span>{daysLeft(activatedSub.expiresAt)} {isAr ? "يوم" : "days"}</span>
              </div>
              <div className="h-1 rounded-full" style={{ background: "var(--muted)" }}>
                <div className="h-full rounded-full" style={{ width: "100%", background: "var(--primary)" }} />
              </div>
            </div>
          </div>
          <button onClick={() => { setStep("plans"); setSelectedPlan(null); setCode(""); setActivatedSub(null); }}
            className="w-full h-10 rounded-xl border text-xs" style={{ borderColor: colors.border, color: colors.sub }}>
            {isAr ? "رجوع" : "Back"}
          </button>
        </div>
      )}
    </div>
  );
}
