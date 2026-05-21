import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import axios from "axios";

interface SubscriptionsProps {
  agentData: any;
  lang: string;
}

type Step = "plans" | "server" | "pay" | "redeem" | "success";

const PLANS = [
  {
    id: "pro", name: "PRO", nameAr: "PRO",
    monthlyPrice: 7, yearlyPrice: 70,
    desc: { ar: "شهري", en: "Monthly" }, descYearly: { ar: "سنوي", en: "Yearly" },
    features: ["100 actions/day", "Full server management", "Image generation", "Ticket system"],
    featuresAr: ["100 إجراء/يوم", "إدارة كاملة للسيرفر", "توليد صور", "نظام تذاكر"],
  },
  {
    id: "max", name: "MAX", nameAr: "MAX",
    monthlyPrice: 14, yearlyPrice: 140,
    desc: { ar: "شهري", en: "Monthly" }, descYearly: { ar: "سنوي", en: "Yearly" },
    features: ["Unlimited actions", "AI characters", "Advanced vision", "Priority support", "Everything unlocked"],
    featuresAr: ["لا نهائي إجراءات", "شخصيات ذكاء اصطناعي", "تحليل صور متقدم", "أولوية الدعم", "كل شيء مفتوح"],
  },
];

export default function Subscriptions({ agentData, lang }: SubscriptionsProps) {
  const isAr = lang === "ar";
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
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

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
      const msgs: Record<string, { en: string; ar: string }> = {
        invalid_code:       { en: "Invalid code",                    ar: "الكود غير صحيح" },
        code_used:          { en: "Code already used",               ar: "أخذت هذا الرمز سابقاً" },
        already_subscribed: { en: "Server already has subscription", ar: "السيرفر لديه اشتراك مسبقاً" },
      };
      setCodeError(msgs[e]?.[isAr ? "ar" : "en"] || (isAr ? "حدث خطأ" : "Something went wrong"));
    } finally {
      setCodeLoading(false);
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(isAr ? "ar-SA" : "en-US", { year: "numeric", month: "long", day: "numeric" });

  const daysLeft = (iso: string) =>
    Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));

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

  const handleCodeEnter = useCallback(() => {
    setStep("redeem");
    handleRedeem();
  }, []);

  return (
    <div className="max-w-lg mx-auto px-4 py-8" dir={isAr ? "rtl" : "ltr"}>
      <div className="flex items-center gap-2 text-xs mb-6" style={{ color: "var(--muted-foreground)" }}>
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
            <h1 className="text-xl font-semibold" style={{ color: "var(--foreground)" }}>
              {isAr ? "اختر باقتك" : "Choose your plan"}
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
              {isAr ? "اشترك واستمتع بكل المميزات" : "Subscribe and unlock all features"}
            </p>
          </div>

          <div className="flex bg-muted rounded-lg p-0.5 w-fit">
            <button onClick={() => setYearly(false)} className="px-4 py-1.5 rounded-md text-xs font-medium transition-all" style={{ background: !yearly ? "var(--background)" : "transparent", color: !yearly ? "var(--foreground)" : "var(--muted-foreground)", boxShadow: !yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none" }}>{isAr ? "شهري" : "Monthly"}</button>
            <button onClick={() => setYearly(true)} className="px-4 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5" style={{ background: yearly ? "var(--background)" : "transparent", color: yearly ? "var(--foreground)" : "var(--muted-foreground)", boxShadow: yearly ? "0 1px 2px rgba(0,0,0,0.04)" : "none" }}>{isAr ? "سنوي" : "Yearly"}<span className="text-[9px] px-1 rounded" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>-20%</span></button>
          </div>

          <div className="grid gap-3">
            {PLANS.map(p => {
              const price = yearly ? p.yearlyPrice : p.monthlyPrice;
              return (
                <div key={p.id} onClick={() => handlePickPlan({ ...p, price })} className="group p-4 rounded-xl border cursor-pointer transition-all duration-200 hover:border-primary/50 hover:shadow-sm" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>{isAr ? p.nameAr : p.name}</h3>
                      <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{isAr ? (yearly ? p.descYearly.ar : p.desc.ar) : (yearly ? p.descYearly.en : p.desc.en)}</p>
                    </div>
                    <div className="text-right overflow-hidden">
                      <div className="relative h-7">
                        <p className="text-lg font-semibold absolute inset-0 transition-all duration-300 ease-out" style={{
                          color: "var(--foreground)",
                          transform: `translateY(${yearly ? "0" : "0"})`,
                          opacity: 1,
                          animation: yearly ? "slideIn 0.3s ease-out" : "slideIn 0.3s ease-out",
                        }} key={`price-${p.id}-${yearly}`}>${price}</p>
                      </div>
                      <p className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>{yearly ? (isAr ? "السنة" : "/yr") : (isAr ? "الشهر" : "/mo")}</p>
                    </div>
                  </div>
                  <div className="h-px bg-border mb-3" />
                  <ul className="space-y-1">
                    {(isAr ? p.featuresAr : p.features).map((f, i) => (
                      <li key={i} className="text-xs flex items-center gap-2" style={{ color: "var(--muted-foreground)" }}>
                        <svg className="w-3 h-3 shrink-0 transition-colors duration-200 group-hover:stroke-primary" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <style>{`
            @keyframes slideIn {
              0% { transform: translateY(12px); opacity: 0; }
              100% { transform: translateY(0); opacity: 1; }
            }
          `}</style>
        </div>
      )}

      {step === "server" && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-sm font-medium mb-1" style={{ color: "var(--foreground)" }}>{isAr ? "السيرفر" : "Server"}</p>
            <p className="text-xs mb-4" style={{ color: "var(--muted-foreground)" }}>{isAr ? "اختر السيرفر اللي تبي تفعّل عليه" : "Choose the server to activate"}</p>

            <div className="relative" ref={ref}>
              <button onClick={() => setOpen(!open)} className="w-full h-12 rounded-xl px-3 text-sm text-left flex items-center gap-3 transition-all duration-200" style={{ border: `1px solid ${open ? "var(--primary)" : "var(--border)"}`, background: "var(--background)" }}>
                {selectedGuildId ? (() => {
                  const g = guilds.find(x => x.id === selectedGuildId);
                  return g ? (
                    <div className="flex items-center gap-3 w-full">
                      {g.icon ? <img src={`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png`} className="w-7 h-7 rounded-lg shrink-0" />
                        : <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0" style={{ background: "var(--muted)" }}>{g.name?.[0]?.toUpperCase()}</div>}
                      <span className="flex-1 truncate" style={{ color: "var(--foreground)" }}>{g.name}</span>
                      <svg className="w-3.5 h-3.5 transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "rotate(0)", color: "var(--muted-foreground)" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
                    </div>
                  ) : null;
                })() : (
                  <span style={{ color: "var(--muted-foreground)" }} className="flex items-center gap-2">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                    {isAr ? "اختر سيرفر..." : "Select a server..."}
                  </span>
                )}
              </button>
              {open && (
                <div className="absolute z-50 mt-1 w-full rounded-xl border overflow-hidden shadow-lg animate-in fade-in slide-in-from-top-1 duration-200" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                  {guilds.length === 0 ? (
                    <div className="p-4 text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{isAr ? "لا توجد سيرفرات" : "No servers"}</div>
                  ) : (
                    guilds.map(guild => {
                      const sel = guild.id === selectedGuildId;
                      return (
                        <button key={guild.id} onClick={() => { setSelectedGuildId(guild.id); setCheckError(""); setExistingSub(null); setOpen(false); }}
                          className="w-full flex items-center gap-3 px-3 py-3 text-left transition-colors duration-150"
                          style={{ background: sel ? "var(--primary)" : "transparent", color: sel ? "var(--primary-foreground)" : "var(--foreground)" }}>
                          {guild.icon ? <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} className="w-8 h-8 rounded-lg shrink-0" />
                            : <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0" style={{ background: sel ? "var(--primary-foreground)" : "var(--muted)", color: sel ? "var(--primary)" : "var(--muted-foreground)" }}>{guild.name?.[0]?.toUpperCase()}</div>}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{guild.name}</p>
                            <p className="text-[10px]" style={{ color: sel ? "var(--primary-foreground)" : "var(--muted-foreground)", opacity: sel ? 0.8 : 1 }}>{guild.hasBot ? (isAr ? "مفعّل" : "Active") : (isAr ? "بدون بوت" : "No bot")}</p>
                          </div>
                          {sel && <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {freeTrial && !existingSub && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.2)", color: "#A68B00" }}>
                {isAr ? `⚠️ استخدمت فترة مجانية سابقاً: ${freeTrial.code}` : `⚠️ Used free trial: ${freeTrial.code}`}
              </div>
            )}

            {checkError && (
              <div className="mt-3 space-y-3">
                <p className="text-xs" style={{ color: "var(--destructive)" }}>{checkError}</p>
                {existingSub && (
                  <div className="p-3 rounded-lg border" style={{ background: "var(--background)", borderColor: "var(--border)" }}>
                    {[
                      { label: isAr ? "الخطة" : "Plan", value: existingSub.plan === "monthly" ? (isAr ? "شهري" : "Monthly") : existingSub.plan === "3days" ? (isAr ? "تجريبي" : "Trial") : (isAr ? "سنوي" : "Yearly") },
                      { label: isAr ? "ينتهي" : "Expires", value: formatDate(existingSub.expiresAt) },
                      { label: isAr ? "متبقي" : "Left", value: `${daysLeft(existingSub.expiresAt)} ${isAr ? "يوم" : "days"}` },
                    ].map(r => (
                      <div key={r.label} className="flex justify-between text-xs py-1">
                        <span style={{ color: "var(--muted-foreground)" }}>{r.label}</span>
                        <span style={{ color: "var(--foreground)" }}>{r.value}</span>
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
          <div className="p-4 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-xs mb-3" style={{ color: "var(--muted-foreground)" }}>{isAr ? "ملخص" : "Summary"}</p>
            <div className="space-y-2 text-sm">
              {[
                { label: isAr ? "الخطة" : "Plan", value: isAr ? selectedPlan?.nameAr : selectedPlan?.name },
                { label: isAr ? "السعر" : "Price", value: `$${selectedPlan?.price}` },
                { label: isAr ? "السيرفر" : "Server", value: selectedGuild?.name },
              ].map(r => (
                <div key={r.label} className="flex justify-between">
                  <span style={{ color: "var(--muted-foreground)" }}>{r.label}</span>
                  <span style={{ color: "var(--foreground)" }}>{r.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-xs mb-3" style={{ color: "var(--muted-foreground)" }}>{isAr ? "طريقة الدفع" : "Payment Method"}</p>
            <div className="space-y-2">
              <button onClick={() => { setPayMethod("paypal"); window.open(`https://paypal.me/YOUR_PAYPAL/${selectedPlan?.price}`, "_blank"); }}
                className="w-full p-3 rounded-lg border text-sm text-left flex items-center gap-3 transition-all hover:border-primary/50"
                style={{ borderColor: payMethod === "paypal" ? "var(--primary)" : "var(--border)", background: payMethod === "paypal" ? "var(--primary)" : "transparent" }}>
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#0070BA"><path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797H9.217c-.566 0-1.044.353-1.2.88l-.942 3.93c-.116.48-.478.837-.976.837l-3.017.001c-.358 0-.659-.242-.725-.586l.164.831c.066.344.367.586.724.586h3.016c.5 0 .862-.357.976-.837l.944-3.93c.157-.527.634-.88 1.2-.88h1.49c4.298 0 7.663-1.747 8.647-6.797.03-.149.054-.294.077-.437.292-1.868-.003-3.138-1.012-4.287C17.938.543 15.928 0 13.358 0H5.998c-.524 0-.972.382-1.054.902L2.472 18.502c-.046.288.174.543.463.543H7.54l.536-3.245.219-1.356a.641.641 0 0 1 .633-.504h1.49c3.387 0 5.847-1.23 6.637-4.778.04-.184.074-.37.1-.558.37-1.924-.22-3.34-1.675-4.214-.912-.547-2.19-.788-3.582-.788H8.575c-.498 0-.933.344-1.02.82L5.362 18.896Z"/></svg>
                <span className="flex-1" style={{ color: payMethod === "paypal" ? "var(--primary-foreground)" : "var(--foreground)" }}>PayPal</span>
              </button>
              <button onClick={() => setPayMethod(payMethod === "code" ? null : "code")}
                className="w-full p-3 rounded-lg border text-sm text-left flex items-center gap-3 transition-all hover:border-primary/50"
                style={{ borderColor: payMethod === "code" ? "var(--primary)" : "var(--border)", background: payMethod === "code" ? "var(--primary)" : "transparent" }}>
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                <span className="flex-1" style={{ color: payMethod === "code" ? "var(--primary-foreground)" : "var(--foreground)" }}>{isAr ? "كود اشتراك" : "Code"}</span>
              </button>
            </div>

            {payMethod === "code" && (
              <div className="mt-4 space-y-3">
                <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleCodeEnter()}
                  placeholder={isAr ? "أدخل الكود" : "Enter code"}
                  className="h-11 rounded-lg text-sm font-mono tracking-widest" style={{ borderColor: "var(--border)", background: "var(--background)" }} />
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
          <div className="p-5 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-sm font-medium mb-1" style={{ color: "var(--foreground)" }}>{isAr ? "كود الاشتراك" : "Subscription Code"}</p>
            <p className="text-xs mb-4" style={{ color: "var(--muted-foreground)" }}>{isAr ? "أدخل الكود اللي حصلت عليه" : "Enter the code you received"}</p>
            <Input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
              onKeyDown={e => e.key === "Enter" && handleRedeem()}
              placeholder={isAr ? "مثال: PRO-ABCD-1234" : "e.g. PRO-ABCD-1234"}
              className="h-12 rounded-xl text-sm font-mono tracking-widest" style={{ borderColor: "var(--border)", background: "var(--background)" }} />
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
          <div className="p-6 rounded-xl border text-center" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <h2 className="text-lg font-semibold mb-1" style={{ color: "var(--foreground)" }}>{isAr ? "تم التفعيل!" : "Activated!"}</h2>
            <p className="text-sm mb-4" style={{ color: "var(--muted-foreground)" }}>
              {isAr
                ? `سيرفرك الآن على خطة ${selectedPlan?.nameAr || "PRO"}`
                : `Server upgraded to ${selectedPlan?.name || "PRO"}`}
            </p>
            <div className="h-px bg-border mb-4" />
            <div className="space-y-2 text-sm text-left">
              {[
                { label: isAr ? "السيرفر" : "Server", value: activatedSub.guildName },
                { label: isAr ? "الكود" : "Code", value: activatedSub.code },
                { label: isAr ? "تاريخ التفعيل" : "Activated", value: formatDate(activatedSub.activatedAt) },
                { label: isAr ? "ينتهي" : "Expires", value: formatDate(activatedSub.expiresAt) },
              ].map(r => (
                <div key={r.label} className="flex justify-between">
                  <span style={{ color: "var(--muted-foreground)" }}>{r.label}</span>
                  <span style={{ color: "var(--foreground)" }}>{r.value}</span>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-xs mb-1" style={{ color: "var(--muted-foreground)" }}>
                <span>{isAr ? "متبقي" : "Left"}</span>
                <span>{daysLeft(activatedSub.expiresAt)} {isAr ? "يوم" : "days"}</span>
              </div>
              <div className="h-1 rounded-full" style={{ background: "var(--muted)" }}>
                <div className="h-full rounded-full" style={{ width: "100%", background: "var(--primary)" }} />
              </div>
            </div>
          </div>
          <button onClick={() => { setStep("plans"); setSelectedPlan(null); setCode(""); setActivatedSub(null); setPayMethod(null); }}
            className="w-full h-10 rounded-xl border text-xs" style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
            {isAr ? "رجوع" : "Back"}
          </button>
        </div>
      )}
    </div>
  );
}
