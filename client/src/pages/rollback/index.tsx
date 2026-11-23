import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { TextureButton as Button } from "@/components/ui/texture-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { FileJson, History, Layout, RotateCcw, ShieldCheck, Smile, UserCheck } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
import { EmptyState, PageShell, ProLockedControl, GoldenDroxBadge } from "@/components/dashboard";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { doneLoading } from "@/components/ui/skeleton";
import { getT, type RestoreOptions } from "./constants";
import { RestoreDialog } from "./components/RestoreDialog";
export default function RollbackServer() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const [lang, setLang] = useState(
    () => localStorage.getItem("ui-lang") || "en",
  );
  const { toast } = useToast();
  const t = getT(lang);
  const isAr = lang === "ar";
  // Restore / import are admin-gated (dormant in default mode — no fallback lock).
  const { locked: restoreLocked } = useGate("rollback", "rollback.restore");
  const { locked: importLocked } = useGate("rollback", "rollback.import");
  // Built-in cap of 3 backups overlaid by the admin-tunable premium gate
  // "rollback.backups" (override wins; -1 → unlimited; page freed → ∞).
  const backupLimit = useFreeLimit("rollback.backups", 3, "rollback");
  const [backups, setBackups] = useState<any[]>([]);
  const backupCapReached = backups.length >= backupLimit;
  const [initialLoading, setInitialLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<any | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreOptions, setRestoreOptions] = useState<RestoreOptions>({
    channels: true,
    roles: true,
    categories: true,
    permissions: true,
    emojis: true,
    deleteAll: false,
  });
  const [importCode, setImportCode] = useState("");
  const [showImportDialog, setShowImportDialog] = useState(false);
  const handleCopyCode = (backup: any) => {
    try {
      const shortCode = Math.random()
        .toString(36)
        .substring(2, 14)
        .toUpperCase();
      const sharedBackups = JSON.parse(
        localStorage.getItem("shared_backups") || "{}",
      );
      sharedBackups[shortCode] = backup.data;
      localStorage.setItem("shared_backups", JSON.stringify(sharedBackups));
      navigator.clipboard.writeText(shortCode);
      toast({
        title: lang === "ar" ? "تم النسخ" : "Copied",
        description:
          lang === "ar"
            ? `تم نسخ الرمز: ${shortCode}`
            : `Code copied: ${shortCode}`,
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to copy code",
      });
    }
  };
  const handleImportBackup = async () => {
    if (!importCode) return;
    try {
      let data;
      const sharedBackups = JSON.parse(
        localStorage.getItem("shared_backups") || "{}",
      );
      if (sharedBackups[importCode]) {
        data = sharedBackups[importCode];
      } else {
        const binString = atob(importCode);
        const bytes = Uint8Array.from(binString, (char) => char.charCodeAt(0));
        data = JSON.parse(new TextDecoder().decode(bytes));
      }
      await api.post(`/rollback/import`, { guildId, data });
      toast({ title: t.importSuccess });
      setImportCode("");
      setShowImportDialog(false);
      fetchBackups();
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: t.invalidCode,
      });
    }
  };
  const fetchBackups = async (initial = false) => {
    if (!guildId) return;
    const loadStart = initial ? Date.now() : 0;
    try {
      const res = await api.get(`/rollback/${guildId}`);
      setBackups(res.data || []);
    } catch (err) {
      console.error("Failed to fetch backups", err);
    } finally {
      if (initial) doneLoading(setInitialLoading, loadStart);
    }
  };
  useEffect(() => {
    fetchBackups(true);
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () =>
      window.removeEventListener(
        "lang-change",
        handleLangChange as EventListener,
      );
  }, [guildId]);
  const handleCreateBackup = async () => {
    if (backupCapReached) {
      toast({
        variant: "destructive",
        title: lang === "ar" ? "تنبيه" : "Warning",
        description: t.backupsLimit,
      });
      return;
    }
    setIsLoading(true);
    try {
      await api.post(`/rollback/backup`, { guildId });
      toast({ title: t.backupSuccess });
      fetchBackups();
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to create backup",
      });
    } finally {
      setIsLoading(false);
    }
  };
  const handleDeleteBackup = async (timestamp: string) => {
    try {
      await api.delete(`/rollback/${guildId}/${timestamp}`);
      toast({ title: t.deleteSuccess });
      fetchBackups();
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete backup",
      });
    }
  };
  const handleRestore = async () => {
    if (!selectedBackup) return;
    setIsLoading(true);
    try {
      await api.post(`/rollback/restore`, {
        guildId,
        timestamp: selectedBackup.timestamp,
        options: restoreOptions,
      });
      toast({ title: t.restoreSuccess });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to restore server",
      });
    } finally {
      setIsLoading(false);
      setSelectedBackup(null);
      setRestoreOpen(false);
    }
  };
  // Initial load routes through the shared PageShell skeleton (the ONE loading
  // component) — no page-specific skeleton that would flash a second load.
  if (initialLoading) {
    return <PageShell loading />;
  }
  return (
    <div
      className="min-h-screen font-sans selection:bg-white/10"
      style={{ color: colors.text }}
      dir={isAr ? "rtl" : "ltr"}
    >
      {" "}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full px-4 md:px-6 lg:px-8 py-6 pb-32 space-y-10"
      >
        {" "}
        <div className="flex gap-2">
          {" "}
          <Button
            onClick={handleCreateBackup}
            disabled={isLoading || backupCapReached}
            className="rounded-full bg-white text-black hover:bg-white/90 h-10 px-5 gap-2 text-sm font-semibold"
          >
            {" "}
            {isLoading ? (
              <RotateCcw className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}{" "}
            {isAr ? "نسخة جديدة" : "New Backup"}{" "}
          </Button>{" "}
          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            {" "}
            <ProLockedControl locked={importLocked}>
            <Button
              variant="outline"
              onClick={() => setShowImportDialog(true)}
              className="rounded-full h-10 px-4 gap-2 text-sm"
              style={{ borderColor: colors.border, color: colors.text }}
            >
              {" "}
              <FileJson className="w-4 h-4" />{" "}
              {isAr ? "استيراد" : "Import"}{" "}
            </Button>{" "}
            </ProLockedControl>
            {importLocked && <GoldenDroxBadge feature="استيراد نسخة" />}
            <DialogContent
              className="rounded-3xl"
              style={{
                background: colors.card,
                borderColor: colors.border,
                color: colors.text,
              }}
              dir={isAr ? "rtl" : "ltr"}
            >
              {" "}
              <DialogHeader>
                {" "}
                <DialogTitle className="text-lg font-semibold">
                  {t.importCode}
                </DialogTitle>{" "}
                <DialogDescription
                  className="text-sm"
                  style={{ color: colors.sub }}
                >
                  {t.step4}
                </DialogDescription>{" "}
              </DialogHeader>{" "}
              <div className="py-3">
                {" "}
                <textarea
                  className="w-full h-28 rounded-2xl p-4 text-xs font-mono focus:outline-none resize-none"
                  style={{
                    background: isDark ? "rgba(0,0,0,0.4)" : "#F0F0F0",
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                  }}
                  placeholder={t.codePlaceholder}
                  value={importCode}
                  onChange={(e) => setImportCode(e.target.value)}
                />{" "}
              </div>{" "}
              <DialogFooter>
                {" "}
                <Button
                  onClick={handleImportBackup}
                  className="w-full rounded-[10px] h-11 font-semibold text-white"
                  style={{ background: "#ffffff" }}
                >
                  {" "}
                  {t.importCode}{" "}
                </Button>{" "}
              </DialogFooter>{" "}
            </DialogContent>{" "}
          </Dialog>{" "}
        </div>{" "}
        <div
          className="p-5 rounded-2xl space-y-3"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="flex items-center gap-2 justify-end">
            {" "}
            <span className="text-sm font-medium">{t.howToUse}</span>{" "}
            <ShieldCheck
              className="w-4 h-4"
              style={{ color: colors.sub }}
            />{" "}
          </div>{" "}
          <div className="grid grid-cols-1 gap-1.5 text-right">
            {" "}
            {[t.step1, t.step2, t.step3, t.step4].map((step, i) => (
              <p
                key={i}
                className="text-xs leading-relaxed"
                style={{ color: colors.sub }}
              >
                {step}
              </p>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          {backups.length === 0 ? (
            // Shared empty frame: reui isometric 3D stack with the rollback
            // tree glyph (auto-resolved from the path).
            <EmptyState title={t.noBackups} />
          ) : (
            backups.map((backup) => (
              <div
                key={backup.timestamp}
                className="p-5 rounded-2xl transition-all"
                style={{
                  background: colors.card,
                  border: `1px solid ${colors.border}`,
                }}
              >
                {" "}
                <div className="flex items-center justify-between">
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-500/50 hover:text-red-500 hover:bg-red-500/10 rounded-[10px]"
                      onClick={() => handleDeleteBackup(backup.timestamp)}
                    >
                      {" "}
                      <Trash2 className="w-3.5 h-3.5" />{" "}
                    </Button>{" "}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-[10px]"
                      style={{ color: colors.sub }}
                      onClick={() => handleCopyCode(backup)}
                      title={t.copyCode}
                    >
                      {" "}
                      <FileJson className="w-3.5 h-3.5" />{" "}
                    </Button>{" "}
                    <ProLockedControl locked={restoreLocked}>
                    <Button
                      onClick={() => {
                        setSelectedBackup(backup);
                        setRestoreOpen(true);
                      }}
                      className="rounded-[10px] h-8 px-4 text-xs font-semibold gap-1.5"
                      style={{
                        background: isDark
                          ? "rgba(255,255,255,0.06)"
                          : "#EBEBEB",
                        border: `1px solid ${colors.border}`,
                        color: colors.text,
                      }}
                    >
                      {" "}
                      <RotateCcw className="w-3 h-3" /> {t.restore}{" "}
                    </Button>{" "}
                    </ProLockedControl>
                    {restoreLocked && <GoldenDroxBadge feature="استعادة السيرفر" size={14} />}
                  </div>{" "}
                  <div className="text-right">
                    {" "}
                    <div className="flex items-center justify-end gap-1.5 mb-1">
                      {" "}
                      <History
                        className="w-3.5 h-3.5"
                        style={{ color: colors.sub }}
                      />{" "}
                      <span className="text-xs" style={{ color: colors.sub }}>
                        {" "}
                        {new Date(backup.timestamp).toLocaleString(
                          isAr ? "ar-EG" : "en-US",
                        )}{" "}
                      </span>{" "}
                    </div>{" "}
                    <div
                      className="flex gap-3 justify-end text-[10px]"
                      style={{ color: colors.sub }}
                    >
                      {" "}
                      <span className="flex items-center gap-1">
                        <Layout className="w-3 h-3" />
                        {backup.data?.channels?.length || 0}
                      </span>{" "}
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3 h-3" />
                        {backup.data?.roles?.length || 0}
                      </span>{" "}
                      <span className="flex items-center gap-1">
                        <Smile className="w-3 h-3" />
                        {backup.data?.emojis?.length || 0}
                      </span>{" "}
                    </div>{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            ))
          )}{" "}
        </div>{" "}
      </motion.div>{" "}
      <RestoreDialog
        backup={selectedBackup}
        open={restoreOpen}
        onOpenChange={setRestoreOpen}
        t={t}
        isAr={isAr}
        isLoading={isLoading}
        onRestore={handleRestore}
        restoreOptions={restoreOptions}
        setRestoreOptions={setRestoreOptions}
      />{" "}
    </div>
  );
}
