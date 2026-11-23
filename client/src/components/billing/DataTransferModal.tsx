import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { AlertTriangle, ArrowRightLeft, CheckCircle2, Clock, Coins, Crown, Settings, ShieldAlert } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "@/hooks/useBillingApi";
import { useToast } from "@/hooks/use-toast";

interface DataTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  guildId: string;
  currentBalance?: number;
  currentPlan?: string;
}

export function DataTransferModal({
  isOpen,
  onClose,
  guildId,
  currentBalance = 0,
  currentPlan = "Free",
}: DataTransferModalProps) {
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const { toast } = useToast();
  const billingApi = useBillingApi(guildId);

  const { data: status, isLoading: statusLoading } = billingApi.useTransferStatus();
  const [toGuildId, setToGuildId] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<any>(null);

  const canTransfer = status?.canTransfer ?? true;
  const daysRemaining = status?.daysRemaining ?? 0;
  const isPending = billingApi.transferData.isPending;

  const handleTransfer = () => {
    if (!toGuildId.trim()) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: isAr
          ? "يرجى إدخال معرف السيرفر الجديد (Guild ID)."
          : "Please enter the target server ID.",
      });
      return;
    }

    if (toGuildId.trim() === guildId) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: isAr
          ? "لا يمكن نقل البيانات إلى نفس السيرفر الحالي."
          : "Cannot transfer data to the current server.",
      });
      return;
    }

    if (!confirmed) {
      toast({
        variant: "destructive",
        title: isAr ? "تأكيد مطلوب" : "Confirmation Required",
        description: isAr
          ? "يرجى الموافقة على شروط نقل البيانات أولاً."
          : "Please confirm the data transfer checkbox.",
      });
      return;
    }

    billingApi.transferData.mutate(toGuildId.trim(), {
      onSuccess: (data) => {
        setTransferSuccess(data);
        toast({
          title: isAr ? "تم النقل بنجاح!" : "Transfer Completed!",
          description: isAr
            ? `تم نقل الرصيد والاشتراك والإعدادات إلى ${toGuildId.trim()}`
            : `Data and balance moved to ${toGuildId.trim()}`,
        });
      },
      onError: (err: any) => {
        toast({
          variant: "destructive",
          title: isAr ? "فشل النقل" : "Transfer Failed",
          description: err.response?.data?.error || err.message || "Failed to transfer server data.",
        });
      },
    });
  };

  const handleClose = () => {
    setToGuildId("");
    setConfirmed(false);
    setTransferSuccess(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="max-w-lg p-6 rounded-2xl border"
        style={{
          background: colors.card,
          borderColor: colors.border,
          color: colors.text,
        }}
      >
        <DialogHeader className={isAr ? "text-right" : "text-left"}>
          <div className="flex items-center gap-3 mb-1">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "hsl(var(--foreground) / 0.08)" }}
            >
              <ArrowRightLeft className="w-5 h-5" style={{ color: "hsl(var(--foreground))" }} />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                {isAr ? "نقل بيانات السيرفر (Data Transfer)" : "Server Data Transfer"}
              </DialogTitle>
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "نقل رصيد الـ AI والاشتراك والإعدادات بالكامل إلى سيرفر آخر."
                  : "Move all AI credits, active subscription, and configuration to another server."}
              </p>
            </div>
          </div>
        </DialogHeader>

        {transferSuccess ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">
                {isAr ? "تم نقل البيانات بنجاح!" : "Transfer Completed Successfully!"}
              </h4>
              <p className="text-xs mt-1" style={{ color: colors.sub }}>
                {isAr
                  ? `تم نقل الرصيد ($${transferSuccess.transferredBalance?.toFixed(2) ?? "0.00"}) والاشتراك بنجاح إلى السيرفر الجديد.`
                  : `Transferred balance ($${transferSuccess.transferredBalance?.toFixed(2) ?? "0.00"}) and subscription to target server.`}
              </p>
            </div>
            <div
              className="p-3 rounded-xl border text-xs font-mono inline-block text-white"
              style={{ background: colors.bg, borderColor: colors.border }}
            >
              Target Guild: {toGuildId}
            </div>
            <div>
              <button
                onClick={handleClose}
                className="px-6 h-10 rounded-[10px] text-xs font-semibold transition-all hover:opacity-90 active:scale-[0.97] bg-[hsl(var(--foreground))] text-[hsl(var(--background))]"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {/* Cooldown Status Alert */}
            {statusLoading ? (
              <div className="flex items-center gap-2 text-xs py-2" style={{ color: colors.sub }}>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isAr ? "جاري فحص حالة الأهلية..." : "Checking transfer eligibility..."}</span>
              </div>
            ) : !canTransfer ? (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
                <Clock className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-300">
                    {isAr ? "فترة التهدئة نشطة (14 يومًا)" : "14-Day Cooldown Active"}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    {isAr
                      ? `تم نقل بيانات هذا السيرفر مؤخراً. يتبقى ${daysRemaining} يوم(أيام) لإتاحة النقل مرة أخرى.`
                      : `This server data was recently transferred. You can transfer again in ${daysRemaining} day(s).`}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-orange-500/20 bg-orange-500/5 flex items-start gap-2.5 text-xs text-blue-200">
                <ShieldAlert className="w-4 h-4 shrink-0 text-orange-400 mt-0.5" />
                <div>
                  <span className="font-semibold text-orange-300">
                    {isAr ? "قيد الأمان الـ 14 يومًا:" : "14-Day Security Policy:"}
                  </span>{" "}
                  {isAr
                    ? "يمكن نقل بيانات السيرفر مرة واحدة كل 14 يومًا لحماية الحساب والرصيد."
                    : "Data transfers can only be performed once every 14 days to prevent abuse."}
                </div>
              </div>
            )}

            {/* Transferred Assets Summary */}
            <div
              className="p-3.5 rounded-xl border space-y-2.5"
              style={{ background: colors.bg, borderColor: colors.border }}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: colors.sub }}>
                {isAr ? "العناصر التي سيتم نقلها:" : "What will be moved:"}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div
                  className="p-2.5 rounded-lg border text-center"
                  style={{ background: colors.card, borderColor: colors.border }}
                >
                  <Coins className="w-4 h-4 mx-auto mb-1 text-emerald-400" />
                  <p className="text-[10px]" style={{ color: colors.sub }}>
                    {isAr ? "الرصيد" : "Credits"}
                  </p>
                  <p className="text-xs font-bold font-mono text-white">
                    ${currentBalance.toFixed(2)}
                  </p>
                </div>

                <div
                  className="p-2.5 rounded-lg border text-center"
                  style={{ background: colors.card, borderColor: colors.border }}
                >
                  <Crown className="w-4 h-4 mx-auto mb-1 text-purple-400" />
                  <p className="text-[10px]" style={{ color: colors.sub }}>
                    {isAr ? "الاشتراك" : "Plan"}
                  </p>
                  <p className="text-xs font-bold text-white uppercase">{currentPlan}</p>
                </div>

                <div
                  className="p-2.5 rounded-lg border text-center"
                  style={{ background: colors.card, borderColor: colors.border }}
                >
                  <Settings className="w-4 h-4 mx-auto mb-1 text-orange-400" />
                  <p className="text-[10px]" style={{ color: colors.sub }}>
                    {isAr ? "الإعدادات" : "Settings"}
                  </p>
                  <p className="text-xs font-bold text-white">
                    {isAr ? "كاملة" : "Full"}
                  </p>
                </div>
              </div>
            </div>

            {/* Target Guild Input */}
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
                {isAr ? "معرف السيرفر الجديد (Destination Guild ID):" : "Destination Server ID (Guild ID):"}
              </label>
              <input
                type="text"
                value={toGuildId}
                onChange={(e) => setToGuildId(e.target.value.trim())}
                placeholder="e.g. 119876543210987654"
                disabled={!canTransfer || isPending}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono border focus:outline-none transition-all"
                style={{
                  background: colors.bg,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
              <p className="text-[11px] mt-1" style={{ color: colors.sub }}>
                {isAr
                  ? "يمكنك الحصول على معرف السيرفر بالنقر بزر الفأرة الأيمن على السيرفر في Discord واختيار Copy Server ID."
                  : "Right-click the target server in Discord and select Copy Server ID."}
              </p>
            </div>

            {/* Confirmation Checkbox */}
            <label className="flex items-start gap-2.5 cursor-pointer pt-1 select-none">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                disabled={!canTransfer || isPending}
                className="mt-0.5 rounded border-white/20 text-orange-500 focus:ring-0"
              />
              <span className="text-xs leading-relaxed" style={{ color: colors.sub }}>
                {isAr
                  ? "أؤكد رغبتي في نقل جميع الرصيد والاشتراك وإعدادات البوت إلى السيرفر الجديد، وأعلم أنه لا يمكن التراجع عن هذه الخطوة لمدة 14 يومًا."
                  : "I confirm moving all credits, active subscription, and configuration to the destination server, and understand this triggers a 14-day cooldown."}
              </span>
            </label>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t" style={{ borderColor: colors.border }}>
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                className="px-4 h-10 rounded-[10px] text-xs font-semibold transition-colors hover:bg-white/5"
                style={{ color: colors.sub }}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleTransfer}
                disabled={!canTransfer || !confirmed || !toGuildId || isPending}
                className="px-5 h-10 rounded-[10px] text-xs font-semibold transition-all hover:opacity-90 active:scale-[0.97] flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed bg-[hsl(var(--foreground))] text-[hsl(var(--background))]"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{isAr ? "جاري النقل..." : "Transferring..."}</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>{isAr ? "نقل البيانات الآن" : "Transfer Data Now"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
