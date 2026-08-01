import { useState } from "react";
import { Zap, Sparkles, Check } from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useToast } from "@/hooks/use-toast";
import { useBillingApi } from "../hooks/useBillingApi";
import { PayPalTopUpCheckout } from "./PayPalTopUpCheckout";
export function TopUpTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const { toast } = useToast();
  const billingApi = useBillingApi(guildId);
  const { data: packages = [] } = billingApi.useTopupPackages();
  const { data: paypalConfig } = billingApi.usePaypalConfig();
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const selectedPackage = packages.find((p: any) => p.id === selectedPkg);
  const handleCapture = async (capturedOrderId: string) => {
    if (!selectedPkg) return;
    try {
      const result = await billingApi.captureTopup.mutateAsync({
        orderId: capturedOrderId,
        packageId: selectedPkg,
      });
      toast({
        title: isAr ? "تم الشحن بنجاح" : "Top-Up successful",
        description: isAr
          ? `تمت إضافة $${result.credited} إلى رصيدك`
          : `$${result.credited} added to your balance`,
      });
      setSelectedPkg(null);
      setOrderId(null);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "فشل الشحن" : "Top-Up failed",
        description: err.message || (isAr ? "حدث خطأ" : "An error occurred"),
      });
    }
  };
  if (!paypalConfig?.clientId) {
    return (
      <div className="text-center py-16" style={{ color: colors.sub }}>
        {" "}
        <p>
          {isAr ? "PayPal غير متاح حالياً" : "PayPal is not available"}
        </p>{" "}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {" "}
      <div className={isAr ? "text-right" : "text-left"}>
        {" "}
        <h3 className="text-lg font-bold" style={{ color: colors.text }}>
          {" "}
          {t("topup_credits")}{" "}
        </h3>{" "}
        <p className="text-sm mt-1" style={{ color: colors.sub }}>
          {" "}
          {t("purchase_ai_credits_with")}{" "}
        </p>{" "}
      </div>{" "}
      {/* Packages Grid */}{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {" "}
        {packages.map((pkg: any) => {
          const isSelected = selectedPkg === pkg.id;
          const totalCredit = Number(pkg.amountUsd) + Number(pkg.bonusUsd || 0);
          const hasBonus = Number(pkg.bonusUsd || 0) > 0;
          return (
            <button
              key={pkg.id}
              onClick={() => setSelectedPkg(pkg.id)}
              className={`relative p-6 rounded-2xl text-left transition-all ${isSelected ? "ring-2 ring-[#006bff]" : ""}`}
              style={{
                background: colors.card,
                border: `2px solid ${isSelected ? "#006bff" : colors.border}`,
              }}
            >
              {" "}
              {hasBonus && (
                <div
                  className="absolute top-3 right-3 px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1"
                  style={{
                    background: "rgba(0,107,255,0.12)",
                    color: "#006bff",
                  }}
                >
                  {" "}
                  <Sparkles className="w-3 h-3" />{" "}
                  {isAr ? "مكافأة" : "BONUS"}{" "}
                </div>
              )}{" "}
              <div className="flex items-baseline gap-1 mb-2">
                {" "}
                <span
                  className="text-3xl font-bold"
                  style={{ color: colors.text }}
                >
                  {" "}
                  ${pkg.amountUsd}{" "}
                </span>{" "}
                <span className="text-sm" style={{ color: colors.sub }}>
                  {" "}
                  USD{" "}
                </span>{" "}
              </div>{" "}
              {hasBonus && (
                <p className="text-xs mb-3" style={{ color: "#006bff" }}>
                  {" "}
                  {isAr
                    ? `+ $${pkg.bonusUsd} مكافأة`
                    : `+ $${pkg.bonusUsd} bonus`}{" "}
                </p>
              )}{" "}
              <div
                className="flex items-center gap-2 text-sm font-medium"
                style={{ color: colors.text }}
              >
                {" "}
                <Zap className="w-4 h-4" style={{ color: "#006bff" }} />{" "}
                <span>
                  {" "}
                  {isAr ? `${totalCredit} رصيد` : `${totalCredit} credits`}{" "}
                </span>{" "}
              </div>{" "}
              {pkg.label && (
                <p className="text-xs mt-2" style={{ color: colors.sub }}>
                  {" "}
                  {pkg.label}{" "}
                </p>
              )}{" "}
              {isSelected && (
                <div
                  className="absolute top-3 left-3 w-6 h-6 rounded-full flex items-center justify-center"
                  style={{ background: "#006bff" }}
                >
                  {" "}
                  <Check className="w-4 h-4 text-white" />{" "}
                </div>
              )}{" "}
            </button>
          );
        })}{" "}
      </div>{" "}
      {/* PayPal Checkout */}{" "}
      {selectedPackage && (
        <div
          className="p-6 rounded-2xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="mb-4">
            {" "}
            <p className="text-sm font-medium" style={{ color: colors.text }}>
              {" "}
              {isAr ? "تأكيد الشراء" : "Confirm Purchase"}{" "}
            </p>{" "}
            <div className="flex items-baseline gap-2 mt-1">
              {" "}
              <span
                className="text-2xl font-bold"
                style={{ color: colors.text }}
              >
                {" "}
                ${selectedPackage.amountUsd}{" "}
              </span>{" "}
              {Number(selectedPackage.bonusUsd || 0) > 0 && (
                <span className="text-sm" style={{ color: "#006bff" }}>
                  {" "}
                  (+${selectedPackage.bonusUsd} {isAr ? "مكافأة" : "bonus"}
                  ){" "}
                </span>
              )}{" "}
            </div>{" "}
          </div>{" "}
          <PayPalTopUpCheckout
            amount={String(selectedPackage.amountUsd)}
            packageId={selectedPkg}
            guildId={guildId!}
            clientId={paypalConfig.clientId}
            onApprove={(orderId) => handleCapture(orderId)}
            onError={(err) => {
              toast({
                variant: "destructive",
                title: isAr ? "خطأ في الدفع" : "Payment error",
                description: String(err),
              });
            }}
          />{" "}
        </div>
      )}{" "}
    </div>
  );
}
