import { useState } from "react";
import { api, getApiErrorCode } from "@/lib/api";
import { ERROR_MSGS } from "../constants";

export function useSubscriptionFlow(
  selectedGuildId: string,
  guilds: any[],
  isAr: boolean,
  setStep: (step: any) => void,
  selectedPlan: any
) {
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [existingSub, setExistingSub] = useState<any>(null);
  const [freeTrial, setFreeTrial] = useState<any>(null);

  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [activatedSub, setActivatedSub] = useState<any>(null);

  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState("");

  const [discountValidating, setDiscountValidating] = useState(false);
  const [discountError, setDiscountError] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<any>(null);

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

  const handleRedeem = async (code: string) => {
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
      const msgs: any = ERROR_MSGS[e as keyof typeof ERROR_MSGS];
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

  const handleValidateDiscount = async (discountCode: string) => {
    if (!discountCode.trim()) {
      setDiscountError(isAr ? "أدخل كود الخصم" : "Enter discount code");
      return;
    }
    if (!selectedPlan) return;

    setDiscountValidating(true);
    setDiscountError("");
    try {
      const res = await api.post("/discount/validate", {
        code: discountCode.trim(),
        scope: "subscription",
        amount: selectedPlan.price,
        guildId: selectedGuildId,
      });

      if (res.data.valid) {
        setAppliedDiscount(res.data);
        setDiscountError("");
      } else {
        setDiscountError(res.data.reason || (isAr ? "الكود غير صالح" : "Invalid code"));
        setAppliedDiscount(null);
      }
    } catch (err: any) {
      setDiscountError(err.message || (isAr ? "فشل التحقق" : "Validation failed"));
      setAppliedDiscount(null);
    } finally {
      setDiscountValidating(false);
    }
  };

  return {
    checking, checkError, setCheckError,
    existingSub, setExistingSub,
    freeTrial, setFreeTrial,
    codeLoading, codeError, setCodeError,
    activatedSub, setActivatedSub,
    trialLoading, trialError, setTrialError,
    discountValidating, discountError, setDiscountError,
    appliedDiscount, setAppliedDiscount,
    handleCheckServer, handleRedeem, handleActivateTrial, handleValidateDiscount
  };
}
