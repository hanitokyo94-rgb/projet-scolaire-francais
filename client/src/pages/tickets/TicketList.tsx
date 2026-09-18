import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusCircle, Search, Sparkles, Layers } from "lucide-react";
import { Trash2, Settings, Ticket, Hash, Shield } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { EmptyState } from "@/components/dashboard";

interface TicketListProps {
  panels: any[];
  channels?: any[];
  limit?: number | null;
  onNewPanel: () => void;
  onEditPanel: (panel: any) => void;
  onDeletePanel: (id: string) => void;
  readOnly?: boolean;
}

export default function TicketList({
  panels,
  channels = [],
  limit = null,
  onNewPanel,
  onEditPanel,
  onDeletePanel,
  readOnly = false,
}: TicketListProps) {
  const { colors, isDark } = useAppTheme();
  const { lang, isAr } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");

  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  const channelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of channels) {
      if (c && c.id) map.set(c.id, c.name);
    }
    return map;
  }, [channels]);

  const filteredPanels = useMemo(() => {
    if (!searchQuery.trim()) return panels;
    const q = searchQuery.toLowerCase().trim();
    return panels.filter((p) => (p.name || "").toLowerCase().includes(q));
  }, [panels, searchQuery]);

  const unlimited = limit === null || limit === Infinity;
  const isAtLimit = !unlimited && panels.length >= (limit ?? 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5 w-full"
    >
      {/* Top Header & Actions */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isAr ? "sm:flex-row-reverse" : ""}`}>
        <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              background: isDark ? "rgba(99, 102, 241, 0.15)" : "rgba(99, 102, 241, 0.1)",
              color: "#6366f1",
              border: "1px solid rgba(99, 102, 241, 0.2)",
            }}
          >
            <Ticket className="w-5 h-5" />
          </div>
          <div className={isAr ? "text-right" : "text-left"}>
            <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
              <h2 className="text-base font-semibold" style={{ color: colors.text }}>
                {_("لوحات التذاكر", "Ticket Panels", "Panneaux de Tickets")}
              </h2>
              {/* Usage Pill */}
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
                style={{
                  background: isAtLimit
                    ? "rgba(239, 68, 68, 0.12)"
                    : isDark
                    ? "rgba(255, 255, 255, 0.06)"
                    : "rgba(0, 0, 0, 0.05)",
                  color: isAtLimit ? "#ef4444" : colors.sub,
                  border: `1px solid ${isAtLimit ? "rgba(239, 68, 68, 0.25)" : colors.border}`,
                }}
              >
                <span dir="ltr">
                  {panels.length} / {unlimited ? "∞" : limit}
                </span>
              </span>
            </div>
            <p className="text-xs" style={{ color: colors.sub }}>
              {_("أنشئ وأدِر لوحات التذاكر لسيرفرك", "Create and manage ticket panels for your server", "Créez et gérez les panneaux de tickets pour votre serveur")}
            </p>
          </div>
        </div>

        <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse self-start sm:self-auto" : "self-end sm:self-auto"}`}>
          {/* Search if more than 2 panels */}
          {panels.length > 2 && (
            <div className="relative w-44 sm:w-56">
              <Search
                className={`absolute top-2.5 ${isAr ? "right-3" : "left-3"} w-4 h-4 pointer-events-none`}
                style={{ color: colors.sub }}
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={_("بحث عن لوحة...", "Search panel...", "Rechercher...")}
                className={`h-9 text-xs rounded-xl ${isAr ? "pr-9 pl-3 text-right" : "pl-9 pr-3 text-left"}`}
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
            </div>
          )}

          {!readOnly && (
            <Button
              onClick={onNewPanel}
              className="rounded-xl px-5 h-9 text-xs font-semibold gap-2 transition-transform active:scale-95 shadow-sm"
              style={{ background: colors.text, color: colors.bg }}
            >
              <PlusCircle className="w-4 h-4" />
              {_("إنشاء لوحة", "New Panel", "Nouveau Panneau")}
            </Button>
          )}
        </div>
      </div>

      {/* Panel List / Grid */}
      {panels.length === 0 ? (
        <EmptyState
          icon={<Ticket size={24} />}
          title={_("لا توجد لوحات تذاكر بعد", "No ticket panels yet", "Aucun panneau de ticket")}
          description={_(
            "ابدأ بإنشاء أول لوحة تذاكر لتنظيم الدعم الفني وتسهيل التواصل مع أعضاء السيرفر.",
            "Start by creating your first ticket panel to organize support and streamline communication.",
            "Commencez par créer votre premier panneau de tickets pour organiser le support."
          )}
          action={
            !readOnly && (
              <Button
                onClick={onNewPanel}
                className="rounded-xl px-6 h-10 text-xs font-semibold gap-2 shadow-sm"
                style={{ background: colors.text, color: colors.bg }}
              >
                <PlusCircle className="w-4 h-4" />
                {_("إنشاء أول لوحة", "Create First Panel", "Créer le premier panneau")}
              </Button>
            )
          }
        />
      ) : filteredPanels.length === 0 ? (
        <div
          className="text-center py-12 rounded-2xl border border-dashed"
          style={{ borderColor: colors.border }}
        >
          <p className="text-sm font-medium" style={{ color: colors.text }}>
            {_("لا توجد نتائج تطابق بحثك", "No panels match your search", "Aucun résultat trouvé")}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSearchQuery("")}
            className="mt-2 text-xs"
            style={{ color: colors.sub }}
          >
            {_("إلغاء البحث", "Clear search", "Effacer la recherche")}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPanels.map((panel) => {
            const channelName = panel.targetChannel ? channelMap.get(panel.targetChannel) : null;
            const optionsCount = panel.options?.length || 0;
            const isDisabled = Boolean(panel.disabled);

            return (
              <motion.div
                key={panel.id}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.15 }}
                className="p-5 rounded-2xl flex flex-col justify-between transition-all group"
                style={{
                  background: colors.card,
                  border: `1px solid ${colors.border}`,
                }}
              >
                {/* Card Top */}
                <div className="space-y-3">
                  <div className={`flex items-start justify-between gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                    <div className={`flex items-center gap-3 min-w-0 ${isAr ? "flex-row-reverse" : ""}`}>
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                        style={{
                          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                          border: `1px solid ${colors.border}`,
                          color: colors.text,
                        }}
                      >
                        <Ticket className="w-5 h-5" />
                      </div>
                      <div className={`min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                        <h3 className="font-semibold text-sm truncate" style={{ color: colors.text }}>
                          {panel.name || _("لوحة بدون اسم", "Untitled Panel", "Panneau sans titre")}
                        </h3>
                        <div className={`flex items-center gap-1 text-[11px] mt-0.5 ${isAr ? "flex-row-reverse" : ""}`} style={{ color: colors.sub }}>
                          <Layers className="w-3.5 h-3.5 shrink-0 opacity-70" />
                          <span>
                            {optionsCount} {_("خيارات", "options", "options")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status badge */}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        isDisabled
                          ? "bg-zinc-500/10 text-zinc-400 border border-zinc-500/20"
                          : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      }`}
                    >
                      {isDisabled ? _("معطل", "Disabled", "Désactivé") : _("نشط", "Active", "Actif")}
                    </span>
                  </div>

                  {/* Channel indicator */}
                  <div
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs ${isAr ? "flex-row-reverse" : ""}`}
                    style={{
                      background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    <Hash className="w-3.5 h-3.5 shrink-0" style={{ color: colors.sub }} />
                    <span className="truncate" style={{ color: channelName ? colors.text : colors.sub }}>
                      {channelName ? channelName : _("لم يتم تحديد القناة", "Target channel not set", "Canal non défini")}
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div
                  className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 ${isAr ? "flex-row-reverse" : ""}`}
                  style={{ borderColor: colors.border }}
                >
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onEditPanel(panel)}
                    className="rounded-xl h-8 text-xs font-medium gap-1.5 flex-1"
                    style={{
                      borderColor: colors.border,
                      color: colors.text,
                      background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                    }}
                  >
                    <Settings className="w-3.5 h-3.5" />
                    {readOnly ? _("عرض", "View", "Voir") : _("تعديل", "Edit", "Modifier")}
                  </Button>

                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-xl h-8 w-8 text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      onClick={() => onDeletePanel(panel.id)}
                      title={_("حذف اللوحة", "Delete panel", "Supprimer le panneau")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
