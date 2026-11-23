import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { AlertTriangle, Coins, Database, MessageSquare, Settings, ShieldAlert } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "@/hooks/useBillingApi";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface DataDeletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  guildId: string;
}

export function DataDeletionModal({
  isOpen,
  onClose,
  guildId,
}: DataDeletionModalProps) {
  const { colors } = useAppTheme();
  const { isAr } = useTranslation();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const billingApi = useBillingApi(guildId);

  const [confirmText, setConfirmText] = useState("");
  const REQUIRED_KEYWORD = "DELETE";

  const isConfirmed = confirmText.trim().toUpperCase() === REQUIRED_KEYWORD;
  const isPending = billingApi.deleteData.isPending;

  const handleDelete = () => {
    if (!isConfirmed) return;

    billingApi.deleteData.mutate(undefined, {
      onSuccess: () => {
        toast({
          title: isAr ? "تم حذف البيانات بنجاح" : "Data Deleted Successfully",
          description: isAr
            ? "تم مسح جميع بيانات السيرفر بالكامل من النظام."
            : "All server data has been permanently erased.",
        });
        handleClose();
        // Redirect to dashboard overview / servers list
        setTimeout(() => {
          setLocation("/dashboard");
        }, 800);
      },
      onError: (err: any) => {
        toast({
          variant: "destructive",
          title: isAr ? "خطأ أثناء الحذف" : "Deletion Error",
          description:
            err.response?.data?.error || err.message || "Failed to delete server data.",
        });
      },
    });
  };

  const handleClose = () => {
    setConfirmText("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="max-w-md p-6 rounded-2xl border"
        style={{
          background: colors.card,
          borderColor: colors.border,
          color: colors.text,
        }}
      >
        <DialogHeader className={isAr ? "text-right" : "text-left"}>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5 text-rose-500" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-rose-400">
                {isAr ? "حذف بيانات السيرفر نهائيًا" : "Delete All Server Data"}
              </DialogTitle>
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr ? "حق الحذف والنسيان (Right to Erasure / GDPR)" : "Permanent Erasure (Right to Erasure / GDPR)"}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Critical Warning Alert */}
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-start gap-3 text-xs text-rose-200">
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <p className="font-bold text-rose-300">
                {isAr ? "تحذير أمني شديد: لا يمكن التراجع عن هذا الإجراء!" : "Warning: This action is permanent and irreversible!"}
              </p>
              <p className="mt-1 text-[11px] opacity-90 leading-relaxed">
                {isAr
                  ? "سيتم مسح كافة سجلات الرصيد والاشتراكات ومحادثات الذكاء الاصطناعي وإعدادات التذاكر والحماية بصورة نهائية من قواعد البيانات."
                  : "All credit balances, active subscriptions, AI conversation history, and server configurations will be permanently purged from all databases."}
              </p>
            </div>
          </div>

          {/* Purged items breakdown */}
          <div
            className="p-3 rounded-xl border space-y-2 text-xs"
            style={{ background: colors.bg, borderColor: colors.border }}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: colors.sub }}>
              {isAr ? "البيانات التي سيتم مسحها بالكامل:" : "Data to be permanently erased:"}
            </p>
            <ul className="space-y-1 text-[11px]" style={{ color: colors.sub }}>
              <li className="flex items-center gap-2">
                <Coins className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{isAr ? "رصيد الـ AI وسجل المعاملات المالية" : "AI credit wallet & transaction ledger"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Settings className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span>{isAr ? "الاشتراكات وإعدادات البوت والـ Model Tier" : "Subscriptions & server configuration"}</span>
              </li>
              <li className="flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span>{isAr ? "ذاكرة ومحادثات الذكاء الاصطناعي في MongoDB" : "AI conversations & server memory in MongoDB"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{isAr ? "إعدادات التذاكر، الحماية، والترحيب" : "Tickets, protection, and welcome settings"}</span>
              </li>
            </ul>
          </div>

          {/* Type confirmation */}
          <div>
            <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
              {isAr ? (
                <>
                  لتأكيد الحذف، اكتب كلمة <code className="text-rose-400 bg-rose-500/10 px-1 py-0.5 rounded font-mono font-bold">DELETE</code> أدناه:
                </>
              ) : (
                <>
                  To confirm permanent deletion, type <code className="text-rose-400 bg-rose-500/10 px-1 py-0.5 rounded font-mono font-bold">DELETE</code> below:
                </>
              )}
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={isPending}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono border focus:outline-none focus:border-rose-500 transition-all"
              style={{
                background: colors.bg,
                borderColor: colors.border,
                color: colors.text,
              }}
            />
          </div>

          {/* Action buttons */}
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
              onClick={handleDelete}
              disabled={!isConfirmed || isPending}
              className="px-5 h-10 rounded-[10px] text-xs font-semibold transition-all flex items-center gap-2 bg-destructive text-destructive-foreground hover:brightness-110 active:scale-[0.97] disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isAr ? "جاري الحذف..." : "Deleting..."}</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? "حذف البيانات نهائيًا" : "Permanently Delete"}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
