import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import axios from "axios";
import { useAppTheme } from "@/lib/use-app-theme";
import { PLANS, ERROR_MSGS, formatDate, daysLeft, type Step, type CreditsProps } from "./constants";
import { ServerSelect } from "./components/ServerSelect";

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
  const [payMethod, setPayMethod] = useState<"paypal" | "code" | null>(null);
  const [open, setOpen] = useState(false);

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
              return (
                <div key={p.id} onClick={() => handlePickPlan({ ...p, price })}
                  className="group p-4 rounded-xl border cursor-pointer transition-all duration-200 hover:border-primary/50 hover:shadow-sm"
                  style={{ borderColor: colors.border, background: colors.card }}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-sm" style={{ color: colors.text }}>{isAr ? p.nameAr : p.name}</h3>
                      <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? (yearly ? p.descYearly.ar : p.desc.ar) : (yearly ? p.descYearly.en : p.desc.en)}</p>
                    </div>
                    <div className="text-right overflow-hidden">
                      <div className="relative h-7">
                        <p className="text-lg font-semibold" style={{ color: colors.text }} key={`price-${p.id}-${yearly}`}>${price}</p>
                      </div>
                      <p className="text-[10px]" style={{ color: colors.sub }}>{yearly ? (isAr ? "السنة" : "/yr") : (isAr ? "الشهر" : "/mo")}</p>
                    </div>
                  </div>
                  <div className="h-px mb-3" style={{ background: colors.border }} />
                  <ul className="space-y-1">
                    {(isAr ? p.featuresAr : p.features).map((f, i) => (
                      <li key={i} className="text-xs flex items-center gap-2" style={{ color: colors.sub }}>
                        <svg className="w-3 h-3 shrink-0 transition-colors duration-200 group-hover:stroke-primary" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                        {f}
                      </li>
                    ))}
                  </ul>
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
          </div>
        </div>
      )}

      {step === "pay" && (
        <div className="space-y-3">
          <div className="p-4 rounded-xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <p className="text-xs mb-3" style={{ color: colors.sub }}>{isAr ? "ملخص" : "Summary"}</p>
            <div className="space-y-2 text-sm">
              {[
                { label: isAr ? "الخطة" : "Plan", value: isAr ? selectedPlan?.nameAr : selectedPlan?.name },
                { label: isAr ? "السعر" : "Price", value: `$${selectedPlan?.price}` },
                { label: isAr ? "السيرفر" : "Server", value: selectedGuild?.name },
              ].map(r => (
                <div key={r.label} className="flex justify-between">
                  <span style={{ color: colors.sub }}>{r.label}</span>
                  <span style={{ color: colors.text }}>{r.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border" style={{ background: colors.card, borderColor: colors.border }}>
            <p className="text-xs mb-3" style={{ color: colors.sub }}>{isAr ? "طريقة الدفع" : "Payment Method"}</p>
            <div className="space-y-2">
              <button onClick={() => { setPayMethod("paypal"); window.open(`https://paypal.me/YOUR_PAYPAL/${selectedPlan?.price}`, "_blank"); }}
                className="w-full p-3 rounded-lg border text-sm text-left flex items-center gap-3 transition-all hover:border-primary/50"
                style={{ borderColor: payMethod === "paypal" ? "var(--primary)" : colors.border, background: payMethod === "paypal" ? "var(--primary)" : "transparent" }}>
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#0070BA"><path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797H9.217c-.566 0-1.044.353-1.2.88l-.942 3.93c-.116.48-.478.837-.976.837l-3.017.001c-.358 0-.659-.242-.725-.586l.164.831c.066.344.367.586.724.586h3.016c.5 0 .862-.357.976-.837l.944-3.93c.157-.527.634-.88 1.2-.88h1.49c4.298 0 7.663-1.747 8.647-6.797.03-.149.054-.294.077-.437.292-1.868-.003-3.138-1.012-4.287C17.938.543 15.928 0 13.358 0H5.998c-.524 0-.972.382-1.054.902L2.472 18.502c-.046.288.174.543.463.543H7.54l.536-3.245.219-1.356a.641.641 0 0 1 .633-.504h1.49c3.387 0 5.847-1.23 6.637-4.778.04-.184.074-.37.1-.558.37-1.924-.22-3.34-1.675-4.214-.912-.547-2.19-.788-3.582-.788H8.575c-.498 0-.933.344-1.02.82L5.362 18.896Z"/></svg>
                <span className="flex-1" style={{ color: payMethod === "paypal" ? "var(--primary-foreground)" : colors.text }}>PayPal</span>
              </button>
              <button onClick={() => setPayMethod(payMethod === "code" ? null : "code")}
                className="w-full p-3 rounded-lg border text-sm text-left flex items-center gap-3 transition-all hover:border-primary/50"
                style={{ borderColor: payMethod === "code" ? "var(--primary)" : colors.border, background: payMethod === "code" ? "var(--primary)" : "transparent" }}>
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                <span className="flex-1" style={{ color: payMethod === "code" ? "var(--primary-foreground)" : colors.text }}>{isAr ? "كود اشتراك" : "Code"}</span>
              </button>
            </div>

            {payMethod === "code" && (
              <div className="mt-4 space-y-3">
                <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
                  onKeyDown={e => e.key === "Enter" && setStep("redeem")}
                  placeholder={isAr ? "أدخل الكود" : "Enter code"}
                  className="h-11 rounded-lg text-sm font-mono tracking-widest" style={{ borderColor: colors.border, background: colors.bg }} />
                {codeError && <p className="text-xs" style={{ color: "var(--destructive)" }}>{codeError}</p>}
                <button onClick={() => { setStep("redeem"); handleRedeem(); }}
                  className="w-full h-11 rounded-xl text-sm font-medium" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                  {isAr ? "تفعيل" : "Redeem"}
                </button>
              </div>
            )}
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
          <button onClick={() => { setStep("plans"); setSelectedPlan(null); setCode(""); setActivatedSub(null); setPayMethod(null); }}
            className="w-full h-10 rounded-xl border text-xs" style={{ borderColor: colors.border, color: colors.sub }}>
            {isAr ? "رجوع" : "Back"}
          </button>
        </div>
      )}
    </div>
  );
}
