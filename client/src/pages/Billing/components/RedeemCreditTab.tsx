import { useState } from "react";
import { Gift, Loader2 } from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useToast } from "@/hooks/use-toast";
import { useBillingApi } from "../hooks/useBillingApi";
export function RedeemCreditTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const { toast } = useToast();
  const billingApi = useBillingApi(guildId);
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const handleRedeem = async () => {
    if (!code.trim()) {
      toast({
        variant: "destructive",
        title: isAr ? "كود مطلوب" : "Code required",
        description: isAr
          ? "يرجى إدخال كود الرصيد"
          : "Please enter a credit code",
      });
      return;
    }
    setRedeeming(true);
    try {
      const result = await billingApi.redeemCreditCode.mutateAsync(
        code.trim().toUpperCase(),
      );
      toast({
        title: isAr ? "تم استبدال الكود بنجاح" : "Code redeemed successfully",
        description: isAr
          ? `تمت إضافة $${result.credited} إلى رصيدك`
          : `$${result.credited} added to your balance`,
      });
      setCode("");
    } catch (err: any) {
      const errorMap: Record<string, { ar: string; en: string }> = {
        not_found: { ar: "الكود غير موجود", en: "Code not found" },
        invalid_type: { ar: "نوع الكود خاطئ", en: "Invalid code type" },
        expired: { ar: "الكود منتهي الصلاحية", en: "Code expired" },
        not_started: { ar: "الكود لم يبدأ بعد", en: "Code not started yet" },
        max_uses_reached: {
          ar: "وصل الكود للحد الأقصى",
          en: "Code max uses reached",
        },
        invalid_amount: { ar: "قيمة الكود خاطئة", en: "Invalid credit amount" },
        plan_not_allowed: {
          ar: "الكود غير متاح لخطتك",
          en: "Code not allowed for your plan",
        },
        already_used_by_user: {
          ar: "استخدمت هذا الكود سابقاً",
          en: "You already used this code",
        },
        already_used_by_guild: {
          ar: "السيرفر استخدم هذا الكود سابقاً",
          en: "This server already used this code",
        },
      };
      const reason = err.response?.data?.reason || "unknown";
      const msg = errorMap[reason] || {
        ar: "فشل استبدال الكود",
        en: "Failed to redeem code",
      };
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: isAr ? msg.ar : msg.en,
      });
    } finally {
      setRedeeming(false);
    }
  };
  return (
    <div className="w-full max-w-2xl space-y-6">
      {" "}
      <div
        className="p-8 rounded-2xl text-center"
        style={{
          background: colors.card,
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        <div
          className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4"
          style={{ background: "rgba(0,107,255,0.12)" }}
        >
          {" "}
          <Gift className="w-8 h-8" style={{ color: "#006bff" }} />{" "}
        </div>{" "}
        <h3 className="text-lg font-bold mb-2" style={{ color: colors.text }}>
          {" "}
          {t("redeem_credit_code")}{" "}
        </h3>{" "}
        <p className="text-sm mb-6" style={{ color: colors.sub }}>
          {" "}
          {t("enter_a_credit_code")}{" "}
        </p>{" "}
        <div className="space-y-4">
          {" "}
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
            placeholder={isAr ? "أدخل الكود هنا" : "Enter code here"}
            disabled={redeeming}
            className="w-full px-4 py-3 rounded-xl text-center text-lg font-mono font-bold uppercase tracking-wider"
            style={{
              background: colors.bg,
              border: `2px solid ${colors.border}`,
              color: colors.text,
            }}
            maxLength={32}
          />{" "}
          <button
            onClick={handleRedeem}
            disabled={redeeming || !code.trim()}
            className="w-full px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "#006bff", color: "#fff" }}
          >
            {" "}
            {redeeming ? (
              <>
                {" "}
                <Loader2 className="w-4 h-4 animate-spin" />{" "}
                {isAr ? "جاري الاستبدال..." : "Redeeming..."}{" "}
              </>
            ) : (
              <>{isAr ? "استبدل الكود" : "Redeem Code"}</>
            )}{" "}
          </button>{" "}
        </div>{" "}
        <p className="text-xs mt-6" style={{ color: colors.sub }}>
          {" "}
          {t("codes_are_casesensitive_and")}{" "}
        </p>{" "}
      </div>{" "}
    </div>
  );
}
