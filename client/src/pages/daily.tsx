import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getSession } from "@/lib/auth";
import axios from "axios";

interface CreditsProps {
  agentData: any;
  lang: string;
}

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    nameAr: "شهري",
    price: "$7.00",
    originalPrice: "$10.00",
    desc: "30 days",
    descAr: "30 يوم",
    features: ["All PRO Modules", "Priority Support", "3 Ticket Panels", "Custom Branding"],
    featuresAr: ["جميع الوحدات PRO", "دعم أولوية", "3 لوحات تذاكر", "علامة تجارية مخصصة"],
    popular: true,
  },
  {
    id: "yearly",
    name: "Yearly",
    nameAr: "سنوي",
    price: "$70.00",
    desc: "365 days — Save 15%",
    descAr: "365 يوم — وفّر 15%",
    features: ["Everything in Monthly", "Lifetime History", "Early Feature Access"],
    featuresAr: ["كل ما في الشهري", "سجل دائم", "وصول مبكر للمميزات"],
  },
  {
    id: "max_monthly",
    name: "MAX",
    nameAr: "MAX",
    price: "$14.00",
    desc: "30 days — All Features",
    descAr: "30 يوم — كل الميزات",
    features: ["Custom Bot Avatar per Server", "Custom Bot Name per Server", "Unlimited Actions", "Everything in PRO"],
    featuresAr: ["صورة بوت مخصصة لكل سيرفر", "اسم بوت مخصص لكل سيرفر", "أوامر لا محدودة", "كل ميزات PRO"],
  },
];

type Step = "plans" | "server" | "redeem" | "success";

export default function Credits({ agentData, lang }: CreditsProps) {
  const isAr = lang === "ar";
  const session = getSession();

  const [step, setStep] = useState<Step>("plans");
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

  useEffect(() => {
    const stored = session?.token
      ? JSON.parse(sessionStorage.getItem(`guilds_${session.token}`) || "[]")
      : [];
    setGuilds(stored);

    if (!stored.length && session?.token) {
      axios.get("/api/guilds", { headers: { Authorization: `Bearer ${session.token}` } })
        .then(r => {
          const list = Array.isArray(r.data) ? r.data : [];
          setGuilds(list);
          sessionStorage.setItem(`guilds_${session.token}`, JSON.stringify(list));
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

      // Check active subscription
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
        setStep("redeem");
      }
    } catch {
      setStep("redeem");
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
      // Check if this is a trial code that was already used in another server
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

  return (
    <div className="space-y-10 pb-20 max-w-xl mx-auto" dir={isAr ? "rtl" : "ltr"}>

      {/* Header */}
      <div className="border-b border-white/5 pb-8 space-y-3">

        {/* Breadcrumb path */}
        {(() => {
          const sep = <span className="text-white/10 text-[10px] mx-0.5">{isAr ? "←" : "/"}</span>;
          const crumb = (label: string, onClick?: () => void) =>
            onClick ? (
              <button onClick={onClick} className="text-[11px] text-white/30 hover:text-white/60 transition-colors font-mono">
                {label}
              </button>
            ) : (
              <span className="text-[11px] text-white/50 font-mono">{label}</span>
            );

          const root = isAr ? "عضوية السيرفر" : "Server Membership";
          const serverLabel = isAr ? "اختر السيرفر" : "Select Server";
          const redeemLabel = isAr ? "استرداد الكود" : "Redeem Code";
          const successLabel = isAr ? "تم التفعيل" : "Activated";

          const parts =
            step === "plans"   ? [crumb(root)] :
            step === "server"  ? [crumb(root, () => setStep("plans")), sep, crumb(serverLabel)] :
            step === "redeem"  ? [crumb(root, () => setStep("plans")), sep, crumb(serverLabel, () => setStep("server")), sep, crumb(redeemLabel)] :
            /* success */        [crumb(root, () => setStep("plans")), sep, crumb(successLabel)];

          return (
            <div className={`flex items-center gap-0.5 flex-wrap ${isAr ? "flex-row-reverse justify-end" : ""}`}>
              {parts}
            </div>
          );
        })()}

        {/* Main title — always Server Membership */}
        <div className={isAr ? "text-right" : "text-left"}>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isAr ? "عضوية السيرفر" : "Server Membership"}
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {step === "plans"   && (isAr ? "اختر الخطة المناسبة لسيرفرك" : "Choose the right plan for your server")}
            {step === "server"  && (isAr ? `الخطة: ${selectedPlan?.nameAr} — ${selectedPlan?.price}` : `Plan: ${selectedPlan?.name} — ${selectedPlan?.price}`)}
            {step === "redeem"  && (isAr ? `السيرفر: ${selectedGuild?.name}` : `Server: ${selectedGuild?.name}`)}
            {step === "success" && (isAr ? "سيرفرك الآن على خطة PRO" : "Your server is now on the PRO plan")}
          </p>
        </div>
      </div>

      {/* ── STEP 1: Plans ── */}
      {step === "plans" && (
        <div className="space-y-3">
          {/* Free plan — read-only */}
          <div className="p-5 bg-card border border-white/5 rounded-2xl space-y-4 opacity-50">
            <div className="flex items-center justify-between">
              <div className={isAr ? "text-right" : "text-left"}>
                <h4 className="text-sm font-semibold">{isAr ? "مجاني" : "Starter"}</h4>
                <p className="text-[10px] text-gray-600 mt-0.5">{isAr ? "الخطة الحالية" : "Current plan"}</p>
              </div>
              <p className="text-lg font-semibold">Free</p>
            </div>
            <ul className={`space-y-1.5 ${isAr ? "text-right" : "text-left"}`}>
              {(isAr
                ? ["استجابة ذكاء اصطناعي أساسية", "سيرفر واحد", "لوحة تذاكر واحدة"]
                : ["Basic AI Response", "1 Server Limit", "1 Ticket Panel"]
              ).map((f, i) => <li key={i} className="text-xs text-gray-600">{f}</li>)}
            </ul>
            <div className="w-full h-10 rounded-xl border border-white/5 flex items-center justify-center">
              <span className="text-xs text-gray-600">{isAr ? "الخطة الحالية" : "Current Plan"}</span>
            </div>
          </div>

          {PLANS.map(plan => (
            <div
              key={plan.id}
              className={`p-5 bg-card border rounded-2xl space-y-4 cursor-pointer transition-all ${
                plan.popular ? "border-white/20 hover:border-white/30" : "border-white/5 hover:border-white/15"
              }`}
              onClick={() => handlePickPlan(plan)}
            >
              <div className="flex items-center justify-between">
                <div className={isAr ? "text-right" : "text-left"}>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold">{isAr ? plan.nameAr : plan.name}</h4>
                    {plan.popular && (
                      <span className="text-[9px] font-bold uppercase tracking-widest text-gray-400 border border-white/10 rounded-full px-2 py-0.5">
                        {isAr ? "الأشهر" : "Popular"}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-600 mt-0.5">{isAr ? plan.descAr : plan.desc}</p>
                </div>
                <div className={isAr ? "text-left" : "text-right"}>
                  <p className="text-lg font-semibold">{plan.price}</p>
                  {plan.originalPrice && (
                    <p className="text-[10px] text-gray-600 line-through">{plan.originalPrice}</p>
                  )}
                </div>
              </div>
              <div className="h-px bg-white/5" />
              <ul className={`space-y-1.5 ${isAr ? "text-right" : "text-left"}`}>
                {(isAr ? plan.featuresAr : plan.features).map((f, i) => (
                  <li key={i} className="text-xs text-gray-500">{f}</li>
                ))}
              </ul>
              <div className={`w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center transition-all ${
                plan.popular ? "bg-white text-black" : "border border-white/10 text-white"
              }`}>
                {isAr ? "اختر هذه الخطة" : "Choose Plan"}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── STEP 2: Server selection ── */}
      {step === "server" && (
        <div className="space-y-4">
          <div className="p-6 bg-card border border-white/5 rounded-2xl space-y-6">

            <div className={isAr ? "text-right" : "text-left"}>
              <p className="text-sm font-semibold">{isAr ? "اختر السيرفر" : "Select Server"}</p>
              <p className="text-[10px] text-gray-600 mt-0.5">
                {isAr ? "السيرفر الذي تريد تفعيل الاشتراك عليه" : "The server you want to activate the subscription on"}
              </p>
            </div>

            <Select
              value={selectedGuildId}
              onValueChange={(v) => { setSelectedGuildId(v); setCheckError(""); setExistingSub(null); }}
            >
              <SelectTrigger className="h-14 bg-black/30 border-white/10 rounded-2xl px-4 text-sm focus:ring-1 focus:ring-white/20">
                {selectedGuildId ? (
                  <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                    {(() => {
                      const g = guilds.find(x => x.id === selectedGuildId);
                      return g ? (
                        <>
                          {g.icon ? (
                            <img src={`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png`} className="w-7 h-7 rounded-lg shrink-0" />
                          ) : (
                            <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {g.name?.[0]?.toUpperCase()}
                            </div>
                          )}
                          <span className="truncate">{g.name}</span>
                        </>
                      ) : <SelectValue placeholder={isAr ? "اختر سيرفر" : "Select a server"} />;
                    })()}
                  </div>
                ) : (
                  <span className="text-gray-600">{isAr ? "اختر سيرفر..." : "Select a server..."}</span>
                )}
              </SelectTrigger>
              <SelectContent className="bg-[#0f0f0f] border-white/10 text-white rounded-2xl overflow-hidden">
                {guilds.length === 0 ? (
                  <div className="p-4 text-center text-xs text-gray-600">
                    {isAr ? "لا توجد سيرفرات" : "No servers found"}
                  </div>
                ) : (
                  guilds.map(guild => (
                    <SelectItem key={guild.id} value={guild.id} className="focus:bg-white/5 py-3 px-4 cursor-pointer">
                      <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                        {guild.icon ? (
                          <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} className="w-7 h-7 rounded-lg shrink-0" />
                        ) : (
                          <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {guild.name?.[0]?.toUpperCase()}
                          </div>
                        )}
                        <div className={isAr ? "text-right" : "text-left"}>
                          <p className="text-sm font-medium">{guild.name}</p>
                          <p className="text-[10px] text-gray-600">
                            {guild.hasBot ? (isAr ? "البوت مفعّل" : "Bot active") : (isAr ? "بدون بوت" : "No bot")}
                          </p>
                        </div>
                      </div>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>

            {freeTrial && !existingSub && (
              <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1">
                <p className="text-xs text-amber-400 font-semibold">
                  {isAr ? "⚠️ أنت استخدمت فترة مجانية في هذا السيرفر من قبل" : "⚠️ This server already used a free trial"}
                </p>
                <p className="text-[10px] text-amber-400/70">
                  {isAr
                    ? `الكود التجريبي: ${freeTrial.code} — يمكنك اشتراك عادي`
                    : `Trial code: ${freeTrial.code} — You can still use a paid subscription`}
                </p>
              </div>
            )}

            {checkError && (
              <div className="space-y-3">
                <p className="text-xs text-red-400/80">{checkError}</p>
                {existingSub && (
                  <div className="p-4 bg-black/20 border border-white/5 rounded-xl space-y-2">
                    {[
                      { label: isAr ? "الخطة" : "Plan",     value: existingSub.plan === "monthly" ? (isAr ? "شهري" : "Monthly") : existingSub.plan === "3days" ? (isAr ? "تجريبي 3 أيام" : "3-Day Trial") : (isAr ? "سنوي" : "Yearly") },
                      { label: isAr ? "ينتهي" : "Expires",  value: formatDate(existingSub.expiresAt) },
                      { label: isAr ? "متبقي" : "Days left", value: `${daysLeft(existingSub.expiresAt)} ${isAr ? "يوم" : "days"}` },
                    ].map(row => (
                      <div key={row.label} className={`flex justify-between text-xs ${isAr ? "flex-row-reverse" : ""}`}>
                        <span className="text-gray-600">{row.label}</span>
                        <span className="text-white">{row.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleCheckServer}
              disabled={!selectedGuildId || checking}
              className="w-full h-11 rounded-full bg-white text-black text-sm font-semibold hover:bg-white/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {checking
                ? (isAr ? "جاري التحقق..." : "Checking...")
                : (isAr ? "تحقق والمتابعة" : "Check & Continue")}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Code redemption ── */}
      {step === "redeem" && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="p-5 bg-card border border-white/5 rounded-2xl space-y-3">
            <p className={`text-[10px] font-bold uppercase tracking-widest text-gray-600 ${isAr ? "text-right" : "text-left"}`}>
              {isAr ? "ملخص الطلب" : "Order Summary"}
            </p>
            <div className="space-y-2">
              {[
                { label: isAr ? "الخطة" : "Plan",   value: isAr ? selectedPlan?.nameAr : selectedPlan?.name },
                { label: isAr ? "السعر" : "Price",  value: selectedPlan?.price },
                { label: isAr ? "المدة" : "Period",  value: isAr ? selectedPlan?.descAr : selectedPlan?.desc },
                { label: isAr ? "السيرفر" : "Server", value: selectedGuild?.name },
              ].map(row => (
                <div key={row.label} className={`flex items-center justify-between text-xs ${isAr ? "flex-row-reverse" : ""}`}>
                  <span className="text-gray-600">{row.label}</span>
                  <span className="text-white font-medium">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Free trial warning in redeem step */}
          {freeTrial && (
            <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1">
              <p className="text-xs text-amber-400 font-semibold">
                {isAr ? "⚠️ أنت استخدمت فترة مجانية في هذا السيرفر من قبل" : "⚠️ This server already used a free trial"}
              </p>
              <p className="text-[10px] text-amber-400/70">
                {isAr ? "الكود التجريبي استُخدم مسبقاً لهذا السيرفر" : "A trial code was previously issued for this server"}
              </p>
            </div>
          )}

          {/* Code input */}
          <div className="p-5 bg-card border border-white/5 rounded-2xl space-y-4">
            <div className={isAr ? "text-right" : "text-left"}>
              <p className="text-sm font-semibold">{isAr ? "كود الاشتراك" : "Subscription Code"}</p>
              <p className="text-[10px] text-gray-600 mt-0.5">
                {isAr ? "أدخل الكود الذي حصلت عليه من الدعم" : "Enter the code you received from support"}
              </p>
            </div>
            <Input
              value={code}
              onChange={e => { setCode(e.target.value.toUpperCase()); setCodeError(""); }}
              onKeyDown={e => e.key === "Enter" && handleRedeem()}
              placeholder={isAr ? "مثال: MONTH-DROX-2026" : "e.g. MONTH-DROX-2026"}
              className="font-mono bg-black/30 border-white/10 h-12 rounded-xl text-sm placeholder:text-gray-700 focus:ring-1 focus:ring-white/20 uppercase tracking-widest"
            />
            {codeError && <p className="text-xs text-red-400/80">{codeError}</p>}
            <button
              onClick={handleRedeem}
              disabled={codeLoading || !code.trim()}
              className="w-full h-11 rounded-full bg-white text-black text-sm font-semibold hover:bg-white/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {codeLoading ? (isAr ? "جاري التفعيل..." : "Activating...") : (isAr ? "تفعيل الاشتراك" : "Activate Subscription")}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 4: Success ── */}
      {step === "success" && activatedSub && (
        <div className="space-y-3">
          <div className="p-6 bg-card border border-white/20 rounded-2xl space-y-5">
            <div className={`space-y-1 ${isAr ? "text-right" : "text-left"}`}>
              <p className="text-base font-semibold text-white">
                {isAr ? "تم تفعيل الاشتراك بنجاح!" : "Subscription activated!"}
              </p>
              <p className="text-[10px] text-gray-600">
                {isAr ? "تم ترقية السيرفر إلى خطة PRO" : "Server has been upgraded to PRO"}
              </p>
            </div>

            <div className="h-px bg-white/5" />

            <div className="space-y-3">
              {[
                { label: isAr ? "السيرفر" : "Server",        value: activatedSub.guildName },
                { label: isAr ? "الخطة" : "Plan",             value: activatedSub.plan === "monthly" ? (isAr ? "شهري" : "Monthly") : (isAr ? "سنوي" : "Yearly") },
                { label: isAr ? "الكود" : "Code",             value: activatedSub.code, mono: true },
                { label: isAr ? "تاريخ التفعيل" : "Activated", value: formatDate(activatedSub.activatedAt) },
                { label: isAr ? "تاريخ الانتهاء" : "Expires",  value: formatDate(activatedSub.expiresAt) },
              ].map(row => (
                <div key={row.label} className={`flex items-center justify-between text-xs ${isAr ? "flex-row-reverse" : ""}`}>
                  <span className="text-gray-600">{row.label}</span>
                  <span className={`text-white font-medium ${row.mono ? "font-mono" : ""}`}>{row.value}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px] text-gray-600">
                <span>{isAr ? "متبقي" : "Remaining"}</span>
                <span>{daysLeft(activatedSub.expiresAt)} {isAr ? "يوم" : "days"}</span>
              </div>
              <div className="h-1 bg-white/5 rounded-full">
                <div className="h-full bg-white/50 rounded-full w-full" />
              </div>
            </div>
          </div>

          <button
            onClick={() => { setStep("plans"); setSelectedPlan(null); setCode(""); setActivatedSub(null); }}
            className="w-full h-10 rounded-xl border border-white/5 text-xs text-gray-600 hover:text-white hover:border-white/10 transition-all"
          >
            {isAr ? "العودة للخطط" : "Back to Plans"}
          </button>
        </div>
      )}
    </div>
  );
}
