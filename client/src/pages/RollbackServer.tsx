import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
  DialogTrigger
} from "@/components/ui/dialog";
import { 
  History, 
  RotateCcw, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  FileJson,
  Layout,
  UserCheck,
  Smile
} from "lucide-react";
import axios from "axios";

export default function RollbackServer() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const { toast } = useToast();
  const [backups, setBackups] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<any | null>(null);
  const [restoreOptions, setRestoreOptions] = useState({
    channels: true,
    roles: true,
    categories: true,
    permissions: true,
    emojis: true,
    deleteAll: false
  });

  const [importCode, setImportCode] = useState("");
  const [showImportDialog, setShowImportDialog] = useState(false);

  const t = {
    en: {
      title: "Server Backup & Rollback",
      desc: "Backup your server structure and restore it if anything goes wrong.",
      createBackup: "Create Backup",
      backupsLimit: "You can keep up to 3 backups. Delete one to create a new one.",
      restore: "Restore",
      delete: "Delete",
      confirmRestore: "Confirm Restore",
      restoreDesc: "Select what you want to restore from this backup.",
      channels: "Channels",
      roles: "Roles",
      categories: "Categories",
      permissions: "Permissions",
      emojis: "Emojis",
      deleteAll: "Delete all and restore from scratch",
      noBackups: "No backups found.",
      backupSuccess: "Backup created successfully.",
      restoreSuccess: "Server restored successfully.",
      deleteSuccess: "Backup deleted successfully.",
      preview: "Backup Preview",
      structure: "Server Structure",
      importExport: "Import / Export",
      copyCode: "Copy Backup Code",
      importCode: "Import using Code",
      codePlaceholder: "Paste backup code here...",
      importSuccess: "Backup imported successfully.",
      invalidCode: "Invalid backup code.",
      howToUse: "How to use",
      step1: "1. Create a backup of the source server.",
      step2: "2. Click 'Copy Backup Code' on the backup you want to share.",
      step3: "3. Go to the target server and click 'Import using Code'.",
      step4: "4. Paste the code and click Import, then use Restore to apply it."
    },
    ar: {
      title: "نسخ احتياطي واسترجاع",
      desc: "قم بأخذ نسخة احتياطية لهيكل السيرفر واسترجاعها في حال حدوث أي خطأ.",
      createBackup: "إنشاء نسخة احتياطية",
      backupsLimit: "يمكنك الاحتفاظ بـ 3 نسخ كحد أقصى. احذف نسخة لإنشاء واحدة جديدة.",
      restore: "استرجاع",
      delete: "حذف",
      confirmRestore: "تأكيد الاسترجاع",
      restoreDesc: "حدد الأشياء التي تريد استرجاعها من هذه النسخة.",
      channels: "القنوات",
      roles: "الرتب",
      categories: "الفئات",
      permissions: "الصلاحيات",
      emojis: "الايموجيات",
      deleteAll: "حذف كل شيء والبدء من جديد",
      noBackups: "لا توجد نسخ احتياطية.",
      backupSuccess: "تم إنشاء النسخة الاحتياطية بنجاح.",
      restoreSuccess: "تم استرجاع السيرفر بنجاح.",
      deleteSuccess: "تم حذف النسخة بنجاح.",
      preview: "معاينة النسخة",
      structure: "هيكل السيرفر",
      importExport: "استيراد / تصدير",
      copyCode: "نسخ رمز النسخة",
      importCode: "استيراد عبر الرمز",
      codePlaceholder: "الصدق رمز النسخة هنا...",
      importSuccess: "تم استيراد النسخة بنجاح.",
      invalidCode: "رمز النسخة غير صالح.",
      howToUse: "طريقة الاستخدام",
      step1: "1. قم بإنشاء نسخة احتياطية للسيرفر المصدر.",
      step2: "2. اضغط على 'نسخ رمز النسخة' للنسخة التي تريد مشاركتها.",
      step3: "3. اذهب إلى السيرفر الهدف واضغط على 'استيراد عبر الرمز'.",
      step4: "4. الصق الرمز واضغط استيراد، ثم استخدم زر 'استرجاع' لتطبيقها."
    }
  }[lang as 'en' | 'ar'];

  const handleCopyCode = (backup: any) => {
    try {
      // Generate a short 12-character random code
      const shortCode = Math.random().toString(36).substring(2, 14).toUpperCase();
      
      // Store the backup data in localStorage associated with this short code
      // In a real app, this would be stored in a database
      const sharedBackups = JSON.parse(localStorage.getItem("shared_backups") || "{}");
      sharedBackups[shortCode] = backup.data;
      localStorage.setItem("shared_backups", JSON.stringify(sharedBackups));
      
      navigator.clipboard.writeText(shortCode);
      toast({ 
        title: lang === "ar" ? "تم النسخ" : "Copied", 
        description: lang === "ar" ? `تم نسخ الرمز: ${shortCode}` : `Code copied: ${shortCode}` 
      });
    } catch (err) {
      console.error("Copy error:", err);
      toast({ variant: "destructive", title: "Error", description: "Failed to copy code" });
    }
  };

  const handleImportBackup = async () => {
    if (!importCode) return;
    try {
      let data;
      const sharedBackups = JSON.parse(localStorage.getItem("shared_backups") || "{}");
      
      if (sharedBackups[importCode]) {
        // If it's a short code we recognize
        data = sharedBackups[importCode];
      } else {
        // Fallback for old long base64 codes
        const binString = atob(importCode);
        const bytes = Uint8Array.from(binString, (char) => char.charCodeAt(0));
        const jsonStr = new TextDecoder().decode(bytes);
        data = JSON.parse(jsonStr);
      }
      
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/rollback/import`, { guildId, data }, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      toast({ title: t.importSuccess });
      setImportCode("");
      setShowImportDialog(false);
      fetchBackups();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: t.invalidCode });
    }
  };

  const fetchBackups = async () => {
    if (!guildId) return;
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const res = await axios.get(`/api/rollback/${guildId}`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      setBackups(res.data || []);
    } catch (err) {
      console.error("Failed to fetch backups", err);
    }
  };

  useEffect(() => {
    fetchBackups();
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, [guildId]);

  const handleCreateBackup = async () => {
    if (backups.length >= 3) {
      toast({
        variant: "destructive",
        title: lang === "ar" ? "تنبيه" : "Warning",
        description: t.backupsLimit
      });
      return;
    }

    setIsLoading(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/rollback/backup`, { guildId }, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      toast({ title: t.backupSuccess });
      fetchBackups();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to create backup" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteBackup = async (timestamp: string) => {
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.delete(`/api/rollback/${guildId}/${timestamp}`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      toast({ title: t.deleteSuccess });
      fetchBackups();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete backup" });
    }
  };

  const handleRestore = async () => {
    if (!selectedBackup) return;
    setIsLoading(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/rollback/restore`, { 
        guildId, 
        timestamp: selectedBackup.timestamp,
        options: restoreOptions 
      }, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      toast({ title: t.restoreSuccess });
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to restore server" });
    } finally {
      setIsLoading(false);
      setSelectedBackup(null);
    }
  };

  const getRoleColor = (color: number) => {
    if (!color) return 'inherit';
    return `#${color.toString(16).padStart(6, '0')}`;
  };

  const isAr = lang === "ar";

  return (
    <div className="min-h-screen font-sans selection:bg-white/10" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32 space-y-10">

        <div className="flex gap-2">
          <Button
            onClick={handleCreateBackup}
            disabled={isLoading || backups.length >= 3}
            className="rounded-full bg-white text-black hover:bg-white/90 h-10 px-5 gap-2 text-sm font-semibold"
          >
            {isLoading ? <RotateCcw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {isAr ? "نسخة جديدة" : "New Backup"}
          </Button>

          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" className="rounded-full h-10 px-4 gap-2 text-sm" style={{ borderColor: colors.border, color: colors.text }}>
                <FileJson className="w-4 h-4" />
                {isAr ? "استيراد" : "Import"}
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl" style={{ background: colors.card, borderColor: colors.border, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
              <DialogHeader>
                <DialogTitle className="text-lg font-semibold">{t.importCode}</DialogTitle>
                <DialogDescription className="text-sm" style={{ color: colors.sub }}>{t.step4}</DialogDescription>
              </DialogHeader>
              <div className="py-3">
                <textarea
                  className="w-full h-28 rounded-2xl p-4 text-xs font-mono focus:outline-none resize-none"
                  style={{ background: isDark ? "rgba(0,0,0,0.4)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text }}
                  placeholder={t.codePlaceholder}
                  value={importCode}
                  onChange={(e) => setImportCode(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button onClick={handleImportBackup} className="w-full rounded-xl h-11 font-semibold text-white" style={{ background: "#E8380D" }}>
                  {t.importCode}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* How to use */}
        <div className="p-5 rounded-2xl space-y-3" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <div className="flex items-center gap-2 justify-end">
            <span className="text-sm font-medium">{t.howToUse}</span>
            <ShieldCheck className="w-4 h-4" style={{ color: colors.sub }} />
          </div>
          <div className="grid grid-cols-1 gap-1.5 text-right">
            {[t.step1, t.step2, t.step3, t.step4].map((step, i) => (
              <p key={i} className="text-xs leading-relaxed" style={{ color: colors.sub }}>{step}</p>
            ))}
          </div>
        </div>

        {/* Backups List */}
        <div className="space-y-3">
          {backups.length === 0 ? (
            <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
              <History className="w-10 h-10 mx-auto mb-3" style={{ color: colors.border }} />
              <p className="text-sm" style={{ color: colors.sub }}>{t.noBackups}</p>
            </div>
          ) : (
            backups.map((backup) => (
              <div key={backup.timestamp} className="p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                <div className="flex items-center justify-between">
                  {/* Left: actions */}
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500/50 hover:text-red-500 hover:bg-red-500/10 rounded-xl"
                      onClick={() => handleDeleteBackup(backup.timestamp)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" style={{ color: colors.sub }}
                      onClick={() => handleCopyCode(backup)} title={t.copyCode}>
                      <FileJson className="w-3.5 h-3.5" />
                    </Button>

                    <Dialog>
                      <DialogTrigger asChild>
                        <Button onClick={() => setSelectedBackup(backup)}
                          className="rounded-xl h-8 px-4 text-xs font-semibold gap-1.5"
                          style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}`, color: colors.text }}>
                          <RotateCcw className="w-3 h-3" />
                          {t.restore}
                        </Button>
                      </DialogTrigger>

                      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl p-0" style={{ background: colors.card, borderColor: colors.border, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
                        <div className="p-6 space-y-6">
                          <DialogHeader>
                            <DialogTitle className="text-xl font-semibold text-center">{t.confirmRestore}</DialogTitle>
                            <DialogDescription className="text-center text-sm" style={{ color: colors.sub }}>{t.restoreDesc}</DialogDescription>
                          </DialogHeader>

                          {/* Structure Preview */}
                          <div className="space-y-3">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-right" style={{ color: colors.sub }}>{t.preview}</p>
                            <div className="rounded-2xl overflow-hidden" style={{ background: isDark ? "rgba(0,0,0,0.3)" : "#F5F5F5", border: `1px solid ${colors.border}` }}>
                              <div className="p-4 space-y-2" style={{ borderBottom: `1px solid ${colors.border}` }}>
                                <p className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 justify-end" style={{ color: colors.sub }}>
                                  {t.categories} <Layout className="w-3 h-3" />
                                </p>
                                <div className="space-y-2">
                                  {selectedBackup?.data?.categories?.map((cat: any) => (
                                    <div key={cat.id}>
                                      <p className="text-xs font-semibold text-right" style={{ color: colors.text }}>{cat.name}</p>
                                      <div className="pr-3 mr-1 mt-1 space-y-0.5" style={{ borderRight: `1px solid ${colors.border}` }}>
                                        {selectedBackup?.data?.channels?.filter((ch: any) => ch.parent_id === cat.id).map((ch: any) => (
                                          <p key={ch.id} className="text-[11px] text-right flex items-center justify-end gap-1" style={{ color: colors.sub }}>
                                            {ch.name} <span className="opacity-40">#</span>
                                          </p>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="p-4 space-y-2">
                                <p className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 justify-end" style={{ color: colors.sub }}>
                                  {t.roles} <UserCheck className="w-3 h-3" />
                                </p>
                                <div className="flex flex-wrap gap-1.5 justify-end">
                                  {selectedBackup?.data?.roles?.map((role: any) => (
                                    <span key={role.id} className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                                      style={{ border: `1px solid ${colors.border}`, background: isDark ? "rgba(255,255,255,0.04)" : "#EBEBEB", color: getRoleColor(role.color) }}>
                                      {role.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Restore Options */}
                          <div className="space-y-3">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-right" style={{ color: colors.sub }}>{t.restore}</p>
                            <div className="rounded-2xl overflow-hidden" style={{ background: isDark ? "rgba(0,0,0,0.3)" : "#F5F5F5", border: `1px solid ${colors.border}` }}>
                              {Object.entries(restoreOptions).map(([key, value], i, arr) => (
                                <div key={key} className="flex items-center justify-between p-4 transition-colors" style={{ borderBottom: i < arr.length - 1 ? `1px solid ${colors.border}` : undefined }}>
                                  <Checkbox
                                    id={key}
                                    checked={value}
                                    onCheckedChange={(c) => setRestoreOptions(prev => ({ ...prev, [key]: !!c }))}
                                    className="rounded-md data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500"
                                  />
                                  <label htmlFor={key} className="text-sm cursor-pointer" style={{ color: colors.text }}>
                                    {t[key as keyof typeof t] || key}
                                  </label>
                                </div>
                              ))}
                            </div>
                          </div>

                          <Button onClick={handleRestore} disabled={isLoading}
                            className="w-full h-12 rounded-2xl font-bold text-sm transition-all active:scale-95 text-white"
                            style={{ background: "#E8380D" }}>
                            {isLoading ? <RotateCcw className="w-4 h-4 animate-spin" /> : t.restore}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>

                  {/* Right: info */}
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5 mb-1">
                      <History className="w-3.5 h-3.5" style={{ color: colors.sub }} />
                      <span className="text-xs" style={{ color: colors.sub }}>
                        {new Date(backup.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                      </span>
                    </div>
                    <div className="flex gap-3 justify-end text-[10px]" style={{ color: colors.sub }}>
                      <span className="flex items-center gap-1"><Layout className="w-3 h-3" />{backup.data?.channels?.length || 0}</span>
                      <span className="flex items-center gap-1"><UserCheck className="w-3 h-3" />{backup.data?.roles?.length || 0}</span>
                      <span className="flex items-center gap-1"><Smile className="w-3 h-3" />{backup.data?.emojis?.length || 0}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
