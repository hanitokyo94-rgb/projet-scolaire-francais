import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useParams } from "wouter";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Loader2, Shield, Users, ListFilter, AlertTriangle, Play, HeartPulse, FileDown, FileUp,
  Hash, ChevronDown, Search, Check, Ban
} from "lucide-react";

interface LogChannel {
  id: string;
  name: string;
  type: number;
}

interface LogRole {
  id: string;
  name: string;
  color: number;
}

const translations = {
  ar: {
    title: "سجلات السيرفر (Discord Logger)",
    desc: "سجل متكامل لأحداث السيرفر (دخول/خروج الأعضاء، حذف وتعديل الرسائل، الصوتيات، وتعديلات الرتب والقنوات) يرسل مباشرة لقنوات ديسكورد محددة.",
    saveBtn: "حفظ الإعدادات",
    saving: "جاري الحفظ...",
    loadFailed: "فشل تحميل إعدادات السجلات",
    saveSuccess: "تم حفظ إعدادات السجلات بنجاح!",
    testSuccess: "تم إرسال لوج تجريبي بنجاح! تحقق من قنوات ديسكورد المحددة.",
    testFailed: "فشل إرسال اللوج التجريبي.",
    masterToggle: "تفعيل نظام السجلات",
    masterToggleDesc: "تشغيل أو إيقاف السجلات في السيرفر بالكامل.",
    tabs: {
      general: "الإعدادات العامة",
      channels: "تحديد القنوات",
      events: "الأحداث واللوجات",
      ignores: "الاستثناءات",
      presets: "القوالب الجاهزة",
      health: "حالة النظام"
    },
    general: {
      ignoreBots: "تجاهل البوتات (Ignore Bots)",
      ignoreBotsDesc: "عدم تسجيل أي إجراءات تتم بواسطة بوتات أو تستهدف بوتات.",
      webhookMode: "إرسال عبر الويب هوك (Webhook Mode)",
      webhookModeDesc: "استخدام الويب هوك بدلاً من البوت العادي لإرسال الرسائل لسرعة أكبر وشكل مخصص.",
      embedStyle: "شكل الرسالة (Embed Style)",
      verbosity: "مستوى التفاصيل (Verbosity)",
      locale: "لغة اللوج (Log Language)",
      timeFormat: "تنسيق الوقت",
      dateFormat: "تنسيق التاريخ",
    },
    channels: {
      desc: "حدد القناة المناسبة لكل فئة من اللوجات.",
      members: "لوج الأعضاء",
      membersDesc: "دخول وخروج الأعضاء، تغيير الاسم المستعار، وتعديلات الرتب الخاصة بالعضو.",
      messages: "لوج الرسائل",
      messagesDesc: "تعديل وحذف الرسائل، وحذف الرسائل الجماعي (Bulk Delete).",
      voice: "لوج الصوتيات (Voice)",
      voiceDesc: "دخول وخروج والتنقل بين الرومات الصوتية، ومدة الإقامة بالروم.",
      server: "لوج تعديلات السيرفر",
      serverDesc: "إنشاء وحذف وتعديل القنوات والرتب، وتحديثات سيرفر ديسكورد.",
      automod: "لوج الحماية والتأديب",
      automodDesc: "التايم أوت (Timeout)، وتنبيهات الـ AutoMod والويب هوكس."
    },
    events: {
      desc: "اختر الأحداث الفردية التي ترغب في تسجيلها.",
      memberJoin: "دخول عضو جديد",
      memberLeave: "خروج عضو",
      memberBan: "حظر عضو (Ban)",
      memberUnban: "فك حظر عضو",
      memberTimeout: "إعطاء تايم أوت / إزالته",
      avatarChange: "تغيير الصورة الشخصية (Avatar)",
      messageDelete: "حذف رسالة",
      messageEdit: "تعديل رسالة",
      messageDeleteBulk: "حذف رسائل جماعي",
      attachmentLog: "تسجيل المرفقات والصور",
      voiceJoin: "دخول روم صوتي",
      voiceLeave: "خروج من روم صوتي",
      voiceMove: "التنقل بين الرومات",
      voiceMuteDeafen: "ميوت / ديفن من السيرفر",
      voiceStreaming: "البث التلفزيوني أو الكاميرا",
      channelCreate: "إنشاء قناة",
      channelDelete: "حذف قناة",
      channelUpdate: "تعديل قناة (الاسم، صلاحيات)",
      roleCreate: "إنشاء رتبة",
      roleDelete: "حذف رتبة",
      roleUpdate: "تعديل رتبة (صلاحيات، لون)",
      emojiUpdate: "تعديلات الإيموجي",
      inviteLog: "إنشاء وحذف روابط الدعوة",
      webhookLog: "تعديلات الويب هوك",
      automodLog: "تنفيذ قواعد AutoMod"
    },
    ignores: {
      channels: "القنوات المتجاهلة",
      channelsDesc: "لن يتم تسجيل أي عمليات حذف أو تعديل للرسائل داخل هذه القنوات.",
      roles: "الرتب المتجاهلة",
      rolesDesc: "أي عضو يمتلك إحدى هذه الرتب لن يتم تسجيل أي إجراءات أو لوجات تخصه.",
      addChannel: "إضافة قناة للاستثناء",
      addRole: "إضافة رتبة للاستثناء"
    },
    presets: {
      desc: "اختر قالباً جاهزاً لضبط الإعدادات بضغطة زر واحدة لتناسب طبيعة سيرفرك.",
      gaming: "سيرفر ألعاب (Gaming)",
      gamingDesc: "يركز على الرومات الصوتية وحالات البوتات والـ AutoMod ويتجاهل تعديلات الرسائل الكثيفة.",
      community: "سيرفر مجتمعي (Community)",
      communityDesc: "لوج متكامل وشامل يغطي دخول الأعضاء وحذف الرسائل والويب هوكس.",
      support: "سيرفر دعم فني (Support)",
      supportDesc: "لوج دقيق يركز على تعديل وحذف الرسائل وتغييرات الرتب لحماية وتتبع المحادثات.",
      minimal: "موجز وبسيط (Minimal)",
      minimalDesc: "يسجل فقط البان والدخول والخروج وحذف الرسائل الأساسية بدون أي إزعاج."
    },
    health: {
      desc: "مؤشرات أداء نظام السجلات وحالته الحالية في السيرفر.",
      sendTest: "إرسال لوج تجريبي",
      sendTestDesc: "إرسال رسالة لوج تجريبية إلى قنوات ديسكورد التي قمت بتحديدها للتحقق من الاتصال والصلاحيات.",
      export: "تصدير الإعدادات",
      exportDesc: "تنزيل إعدادات السجل الحالية كملف JSON لنقلها لسيرفر آخر.",
      import: "استيراد الإعدادات",
      importDesc: "رفع ملف إعدادات JSON لتطبيق الإعدادات فوراً.",
      statusOk: "النظام مستقر ومتصل",
      statusWarning: "تنبيهات النظام",
      warnings: "تحذيرات نشطة:"
    }
  },
  en: {
    title: "Discord Server Logs",
    desc: "A professional Discord logger. Automatically logs joins/leaves, message edits/deletions, voice activities, and server config updates directly to target channels.",
    saveBtn: "Save Settings",
    saving: "Saving...",
    loadFailed: "Failed to load log settings",
    saveSuccess: "Log settings updated successfully!",
    testSuccess: "Test log dispatched successfully! Check your Discord channels.",
    testFailed: "Failed to dispatch test log.",
    masterToggle: "Enable Logging System",
    masterToggleDesc: "Turn server logging features on or off entirely.",
    tabs: {
      general: "General Settings",
      channels: "Channels Mapping",
      events: "Log Events",
      ignores: "Ignore Lists",
      presets: "Presets",
      health: "Diagnostics"
    },
    general: {
      ignoreBots: "Ignore Bots",
      ignoreBotsDesc: "Do not log actions performed by bots or targeting bots.",
      webhookMode: "Webhook Mode",
      webhookModeDesc: "Use custom Discord Webhooks instead of the bot user for faster delivery and beautiful look.",
      embedStyle: "Embed Style",
      verbosity: "Verbosity Level",
      locale: "Logs Language",
      timeFormat: "Time Format",
      dateFormat: "Date Format",
    },
    channels: {
      desc: "Route each log category to the appropriate Discord channel.",
      members: "Member Logs",
      membersDesc: "Logs joins, leaves, nickname changes, avatar changes, and member role updates.",
      messages: "Message Logs",
      messagesDesc: "Logs message deletions, message edits, and bulk message deletes.",
      voice: "Voice Logs",
      voiceDesc: "Logs voice channel joins, moves, leaves, and time spent in voice.",
      server: "Server Logs",
      serverDesc: "Logs channel creations/deletions, role updates, and general guild settings edits.",
      automod: "Protection & Moderation",
      automodDesc: "Logs timeouts, AutoMod rules execution, and webhook adjustments."
    },
    events: {
      desc: "Choose individual events you wish to record.",
      memberJoin: "Member Join",
      memberLeave: "Member Leave/Kick",
      memberBan: "Member Ban",
      memberUnban: "Member Unban",
      memberTimeout: "Member Timeout (Mute)",
      avatarChange: "Avatar Update",
      messageDelete: "Message Delete",
      messageEdit: "Message Edit",
      messageDeleteBulk: "Bulk Message Delete",
      attachmentLog: "Log Attachments & Images",
      voiceJoin: "Voice Join",
      voiceLeave: "Voice Leave",
      voiceMove: "Voice Move",
      voiceMuteDeafen: "Server Mute/Deafen",
      voiceStreaming: "Video/Streaming Status",
      channelCreate: "Channel Create",
      channelDelete: "Channel Delete",
      channelUpdate: "Channel Edit",
      roleCreate: "Role Create",
      roleDelete: "Role Delete",
      roleUpdate: "Role Edit",
      emojiUpdate: "Emoji Updates",
      inviteLog: "Invite Logs",
      webhookLog: "Webhook Logs",
      automodLog: "AutoMod Triggers"
    },
    ignores: {
      channels: "Ignored Channels",
      channelsDesc: "No message deletes or edits will be logged from these channels.",
      roles: "Ignored Roles",
      rolesDesc: "Logs and actions triggered by members holding these roles will be skipped.",
      addChannel: "Add Ignored Channel",
      addRole: "Add Ignored Role"
    },
    presets: {
      desc: "Instantly apply pre-configured logging templates tailored for your guild.",
      gaming: "Gaming Profile",
      gamingDesc: "Focuses on Voice Activities, AutoMod blocks, and keeps chat logs quiet.",
      community: "Community Profile",
      communityDesc: "Comprehensive logging covering joins, bans, webhooks, and deleted content.",
      support: "Technical Support",
      supportDesc: "Heavy focus on message edits, deletions, and role permissions auditing.",
      minimal: "Minimalist",
      minimalDesc: "Logs bans, timeouts, joins, and leaves only. Absolutely no spam."
    },
    health: {
      desc: "System metrics and connection health parameters.",
      sendTest: "Send Test Log",
      sendTestDesc: "Dispatches a mock log embed to your Discord server to confirm permissions.",
      export: "Export Configuration",
      exportDesc: "Download active settings as a JSON file to backup or move to another server.",
      import: "Import Configuration",
      importDesc: "Upload a JSON settings file to overwrite current configurations.",
      statusOk: "System Operational",
      statusWarning: "System Warning Flags",
      warnings: "Active Alerts:"
    }
  },
  fr: {
    title: "Journaux du Serveur",
    desc: "Audits de serveur complets. Enregistre automatiquement les arrivées, départs, messages modifiés/supprimés, activités vocales et modifications de rôles.",
    saveBtn: "Enregistrer les paramètres",
    saving: "Enregistrement...",
    loadFailed: "Échec du chargement des paramètres",
    saveSuccess: "Paramètres mis à jour avec succès!",
    testSuccess: "Log test envoyé avec succès! Vérifiez vos salons Discord.",
    testFailed: "Échec de l'envoi du log test.",
    masterToggle: "Activer le système de logs",
    masterToggleDesc: "Activer ou désactiver l'ensemble du système de logs du serveur.",
    tabs: {
      general: "Paramètres généraux",
      channels: "Salons cibles",
      events: "Événements",
      ignores: "Salons/Rôles ignorés",
      presets: "Profils Prédéfinis",
      health: "Diagnostics"
    },
    general: {
      ignoreBots: "Ignorer les bots",
      ignoreBotsDesc: "Ne pas enregistrer les actions effectuées par des bots.",
      webhookMode: "Mode Webhook",
      webhookModeDesc: "Utiliser des Webhooks Discord pour une livraison plus rapide et un look soigné.",
      embedStyle: "Style d'Embed",
      verbosity: "Niveau de détails",
      locale: "Langue des logs",
      timeFormat: "Format de l'heure",
      dateFormat: "Format de la date",
    },
    channels: {
      desc: "Assignez un salon de réception pour chaque catégorie de logs.",
      members: "Logs des membres",
      membersDesc: "Arrivées, départs, changements de pseudos, avatars et rôles.",
      messages: "Logs des messages",
      messagesDesc: "Suppression, édition de messages et purges de salons.",
      voice: "Logs vocaux",
      voiceDesc: "Connexion, déplacement et déconnexion des salons vocaux.",
      server: "Logs du serveur",
      serverDesc: "Création et suppression de salons, rôles et paramètres généraux.",
      automod: "Logs de protection",
      automodDesc: "Timeouts, règles d'AutoMod déclenchées et modifications de Webhooks."
    },
    events: {
      desc: "Choisissez individuellement les événements à enregistrer.",
      memberJoin: "Arrivée d'un membre",
      memberLeave: "Départ/Expulsion",
      memberBan: "Bannissement",
      memberUnban: "Débannissement",
      memberTimeout: "Timeout appliqué/retiré",
      avatarChange: "Mise à jour d'avatar",
      messageDelete: "Message supprimé",
      messageEdit: "Message modifié",
      messageDeleteBulk: "Purges de salon",
      attachmentLog: "Log des pièces jointes",
      voiceJoin: "Connexion vocale",
      voiceLeave: "Déconnexion vocale",
      voiceMove: "Déplacement vocal",
      voiceMuteDeafen: "Mute/Deaf par modérateur",
      voiceStreaming: "Partage d'écran/Caméra",
      channelCreate: "Salon créé",
      channelDelete: "Salon supprimé",
      channelUpdate: "Salon modifié",
      roleCreate: "Rôle créé",
      roleDelete: "Rôle supprimé",
      roleUpdate: "Rôle modifié",
      emojiUpdate: "Emojis mis à jour",
      inviteLog: "Invitations créées/supprimées",
      webhookLog: "Webhooks modifiés",
      automodLog: "Déclencheurs AutoMod"
    },
    ignores: {
      channels: "Salons ignorés",
      channelsDesc: "Aucun log d'édition ou suppression de message ne sera généré dans ces salons.",
      roles: "Rôles ignorés",
      rolesDesc: "Les actions déclenchées par les membres ayant ces rôles seront ignorées.",
      addChannel: "Ignorer un salon",
      addRole: "Ignorer un rôle"
    },
    presets: {
      desc: "Appliquez instantanément des configurations prédéfinies adaptées à votre serveur.",
      gaming: "Profil Gaming",
      gamingDesc: "Se concentre sur le vocal et l'AutoMod et ignore les logs de messages volumineux.",
      community: "Profil Communauté",
      communityDesc: "Logs complets couvrant les arrivées, bans, purges et modifications.",
      support: "Assistance technique",
      supportDesc: "Accent mis sur les éditions et suppressions de messages pour la sécurité.",
      minimal: "Minimaliste",
      minimalDesc: "Enregistre uniquement les bans, timeouts, arrivées et départs."
    },
    health: {
      desc: "Indicateurs d'état et diagnostics du système de logs.",
      sendTest: "Envoyer un log test",
      sendTestDesc: "Envoie un log de test pour vérifier la connexion et les permissions du bot.",
      export: "Exporter",
      exportDesc: "Télécharger les paramètres sous forme de fichier JSON.",
      import: "Importer",
      importDesc: "Charger un fichier JSON pour écraser les paramètres existants.",
      statusOk: "Système Opérationnel",
      statusWarning: "Alerte de configuration",
      warnings: "Alertes actives:"
    }
  }
};

/* ---------------------------------------------------------------------- */
/*  CustomSelect — branded combobox replacing native <select> elements.   */
/*  Renders a clean trigger button + a portal-mounted dropdown panel      */
/*  with optional search, icons, and a KTAI-orange highlighted state.     */
/* ---------------------------------------------------------------------- */

interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  isDanger?: boolean; // renders option (e.g. "Disabled") in muted/red tone
}

function CustomSelect({
  value,
  onChange,
  options,
  disabled,
  placeholder,
  searchable = true,
  searchPlaceholder,
  emptyLabel,
  isAr,
}: {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const panelHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < panelHeight && rect.top > panelHeight;
    setCoords({
      top: openUpward ? rect.top - panelHeight - 8 : rect.bottom + 8,
      left: rect.left,
      width: rect.width,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handle = () => updatePosition();
    window.addEventListener("scroll", handle, true);
    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("scroll", handle, true);
      window.removeEventListener("resize", handle);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
    if (!open) setQuery("");
  }, [open, searchable]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`group w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none transition-all
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-[#E8380D]/50"}
          ${open ? "border-[#E8380D] ring-2 ring-[#E8380D]/15" : "border-[var(--app-border)]"}
          bg-[var(--app-surface-hover)] text-[var(--app-text)]`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.icon}
          <span className={`truncate ${selected?.isDanger ? "text-red-400" : ""} ${!selected ? "text-[var(--app-muted)] font-normal" : ""}`}>
            {selected ? selected.label : (placeholder ?? "")}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 flex-shrink-0 text-[var(--app-muted)] transition-transform duration-200 ${open ? "rotate-180 text-[#E8380D]" : ""}`}
        />
      </button>

      {open &&
        createPortal(
          <AnimatePresence>
            <motion.div
              ref={panelRef}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                width: coords.width,
                zIndex: 9999,
              }}
              className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl shadow-black/30 overflow-hidden flex flex-col"
            >
              {searchable && (
                <div className="p-2 border-b border-[var(--app-border)] flex-shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3 text-[var(--app-muted)]" />
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchPlaceholder ?? (isAr ? "بحث..." : "Search...")}
                      className="w-full bg-[var(--app-surface-hover)] border border-[var(--app-border)] rounded-lg pl-9 pr-3 py-2 text-sm text-[var(--app-text)] outline-none focus:border-[#E8380D]/50"
                      style={{ textAlign: isAr ? "right" : "left", paddingRight: isAr ? "0.75rem" : undefined, paddingLeft: isAr ? "2.25rem" : undefined }}
                    />
                  </div>
                </div>
              )}

              <div className="overflow-y-auto py-1.5 px-1.5 max-h-[260px]">
                {filtered.length === 0 ? (
                  <div className="px-3 py-6 text-center text-xs text-[var(--app-muted)]">
                    {emptyLabel ?? (isAr ? "لا توجد نتائج" : "No results found")}
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value || "__none__"}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => {
                          if (opt.disabled) return;
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors mb-0.5
                          ${isSelected
                            ? "bg-[#E8380D] text-white"
                            : opt.disabled
                              ? "opacity-40 cursor-not-allowed text-[var(--app-text)]"
                              : "text-[var(--app-text)] hover:bg-[var(--app-surface-hover)]"}
                          ${opt.isDanger && !isSelected ? "text-red-400" : ""}`}
                        style={{ textAlign: isAr ? "right" : "left" }}
                      >
                        <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
                          {opt.icon}
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 flex-shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

export default function ServerLogs() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const handleLang = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLang as EventListener);
    return () => window.removeEventListener("lang-change", handleLang as EventListener);
  }, []);

  const t = translations[lang as "ar" | "en" | "fr"] ?? translations.en;

  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_logs");
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"general" | "channels" | "events" | "ignores" | "presets" | "health">("general");
  const [settings, setSettings] = useState<any>(null);
  const showAdvancedChannels = settings?.showAdvancedChannels || false;
  const [channels, setChannels] = useState<LogChannel[]>([]);
  const [roles, setRoles] = useState<LogRole[]>([]);
  const [healthStatus, setHealthStatus] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const getChannelLabel = (c: LogChannel) => {
    const typesMap: Record<number, string> = {
      0: isAr ? "قناة كتابية" : "Text Channel",
      5: isAr ? "قناة إعلانات" : "Announcement Channel",
      10: isAr ? "ثريد إعلانات" : "Announcement Thread",
      11: isAr ? "ثريد عام" : "Public Thread",
      12: isAr ? "ثريد خاص" : "Private Thread",
      15: isAr ? "قناة فورم" : "Forum Channel"
    };
    const typeLabel = typesMap[c.type] ? ` (${typesMap[c.type]})` : "";
    return `# ${c.name}${typeLabel}`;
  };

  // Builds the option list shared by every channel-target select.
  // `noneLabel` / `noneIsDanger` let us reuse this for both the
  // "Disabled (No Channel)" case and the "Fallback to category" case.
  const buildChannelOptions = (noneLabel: string, noneIsDanger = false): SelectOption[] => [
    {
      value: "",
      label: noneLabel,
      icon: noneIsDanger ? <Ban className="w-4 h-4 text-red-400" /> : undefined,
      isDanger: noneIsDanger,
    },
    ...channels.map((chan) => ({
      value: chan.id,
      label: getChannelLabel(chan),
      icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />,
    })),
  ];

  useEffect(() => {
    const loadData = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const token = session.token;
        if (!token) return;

        const [configRes, channelsRes, rolesRes, statusRes] = await Promise.all([
          axios.get(`/api/logs/${guildId}`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/guilds/${guildId}/roles`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/logs/status/${guildId}`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        setSettings(configRes.data);
        setChannels(channelsRes.data.filter((c: any) => [0, 5, 10, 11, 12, 15].includes(c.type)));
        setRoles(rolesRes.data);
        setHealthStatus(statusRes.data);
      } catch (err) {
        toast({
          title: t.loadFailed,
          description: "Could not load settings.",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [guildId]);

  const handleSave = async (updatedSettings = settings) => {
    if (readOnly) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const token = session.token;

      await axios.post(
        `/api/logs/update`,
        { guildId, settings: updatedSettings },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const statusRes = await axios.get(`/api/logs/status/${guildId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHealthStatus(statusRes.data);

      toast({
        title: t.saveSuccess,
        className: "bg-[#2ECC71] text-white font-bold"
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update logs config.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const triggerTestLog = async () => {
    setIsTesting(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const token = session.token;

      await axios.post(
        `/api/logs/test`,
        { guildId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast({
        title: t.testSuccess,
        className: "bg-[#2ECC71] text-white font-bold"
      });
    } catch (err) {
      toast({
        title: t.testFailed,
        variant: "destructive"
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleToggleEvent = (key: string) => {
    if (readOnly) return;
    const newEvents = { ...settings.events, [key]: !settings.events[key] };
    setSettings({ ...settings, events: newEvents });
  };

  const handleToggleGeneral = (key: string) => {
    if (readOnly) return;
    setSettings({ ...settings, [key]: !settings[key] });
  };

  const handleChannelTarget = (category: string, channelId: string) => {
    if (readOnly) return;
    const newChannels = { ...settings.channels, [category]: channelId || null };
    setSettings({ ...settings, channels: newChannels });
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(settings, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `drox_logs_${guildId}.json`);
    dlAnchorElem.click();
  };

  const handleImport = (e: any) => {
    if (readOnly) return;
    const fileReader = new FileReader();
    fileReader.readAsText(e.target.files[0], "UTF-8");
    fileReader.onload = async (event: any) => {
      try {
        const parsed = JSON.parse(event.target.result);
        setSettings(parsed);
        await handleSave(parsed);
      } catch {
        toast({
          title: "Import Failed",
          description: "Invalid JSON format.",
          variant: "destructive"
        });
      }
    };
  };

  if (isLoading || !settings) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#E8380D]" />
      </div>
    );
  }

  return (
    <div className={`p-6 max-w-6xl mx-auto space-y-6 ${isAr ? "rtl" : "ltr"}`} style={{ textAlign: isAr ? "right" : "left" }}>
      {readOnly && <ReadOnlyBanner scope="manage_logs" />}

      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-[#E8380D]/10 flex items-center justify-center">
            <Shield className="w-6 h-6 text-[#E8380D]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[var(--app-text)] tracking-tight">
              {t.title}
            </h1>
            <p className="text-[var(--app-muted)] text-sm mt-1.5 max-w-2xl leading-relaxed">{t.desc}</p>
          </div>
        </div>
        <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border flex-shrink-0 ${settings.enabled ? "border-[#2ECC71]/30 bg-[#2ECC71]/5" : "border-[var(--app-border)] bg-[var(--app-surface-hover)]"
          }`}>
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${settings.enabled ? "bg-[#2ECC71] shadow-[0_0_8px_rgba(46,204,113,0.6)]" : "bg-[var(--app-muted)]"}`} />
          <span className="font-bold text-sm text-[var(--app-text)]">
            {settings.enabled ? (isAr ? "النظام نشط" : "System Active") : (isAr ? "النظام معطل" : "System Disabled")}
          </span>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) => handleToggleGeneral("enabled")}
            disabled={readOnly}
          />
        </div>
      </div>

      {/* Tab Selectors */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)]">
        {(Object.keys(t.tabs) as Array<keyof typeof t.tabs>).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`relative rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 ${activeTab === tab
                ? "bg-[#E8380D] text-white shadow-sm"
                : "text-[var(--app-muted)] hover:bg-[var(--app-surface-hover)] hover:text-[var(--app-text)]"
              }`}
          >
            {t.tabs[tab]}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <div className="mt-4 min-h-[400px]">
        {activeTab === "general" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Webhook Mode Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-[var(--app-text)]">{t.general.webhookMode}</h3>
                    <p className="text-xs text-[var(--app-muted)] mt-1">{t.general.webhookModeDesc}</p>
                  </div>
                  <Switch
                    checked={settings.webhookMode}
                    onCheckedChange={() => handleToggleGeneral("webhookMode")}
                    disabled={readOnly}
                  />
                </div>
              </div>

              {/* Ignore Bots Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-[var(--app-text)]">{t.general.ignoreBots}</h3>
                    <p className="text-xs text-[var(--app-muted)] mt-1">{t.general.ignoreBotsDesc}</p>
                  </div>
                  <Switch
                    checked={settings.ignoreBots}
                    onCheckedChange={() => handleToggleGeneral("ignoreBots")}
                    disabled={readOnly}
                  />
                </div>
              </div>

              {/* Embed Style Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-3">
                <label className="font-bold text-sm text-[var(--app-text)]">{t.general.embedStyle}</label>
                <CustomSelect
                  isAr={isAr}
                  searchable={false}
                  value={settings.embedStyle}
                  onChange={(val) => setSettings({ ...settings, embedStyle: val })}
                  disabled={readOnly}
                  options={[
                    { value: "modern", label: "Modern (Default)" },
                    { value: "compact", label: "Compact" },
                    { value: "classic", label: "Classic" },
                    { value: "minimal", label: "Minimal" },
                  ]}
                />
              </div>

              {/* Verbosity Level Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-3">
                <label className="font-bold text-sm text-[var(--app-text)]">{t.general.verbosity}</label>
                <CustomSelect
                  isAr={isAr}
                  searchable={false}
                  value={settings.verbosity}
                  onChange={(val) => setSettings({ ...settings, verbosity: val })}
                  disabled={readOnly}
                  options={[
                    { value: "minimal", label: "Minimal" },
                    { value: "standard", label: "Standard (Default)" },
                    { value: "verbose", label: "Verbose (All details)" },
                  ]}
                />
              </div>

              {/* Time format Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-3">
                <label className="font-bold text-sm text-[var(--app-text)]">{t.general.timeFormat}</label>
                <CustomSelect
                  isAr={isAr}
                  searchable={false}
                  value={settings.timeFormat || "12h"}
                  onChange={(val) => setSettings({ ...settings, timeFormat: val })}
                  disabled={readOnly}
                  options={[
                    { value: "12h", label: "12-Hour format (AM/PM)" },
                    { value: "24h", label: "24-Hour format" },
                    { value: "relative", label: "Relative to now" },
                  ]}
                />
              </div>

              {/* Language Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-3">
                <label className="font-bold text-sm text-[var(--app-text)]">{t.general.locale}</label>
                <CustomSelect
                  isAr={isAr}
                  searchable={false}
                  value={settings.locale || "ar"}
                  onChange={(val) => setSettings({ ...settings, locale: val })}
                  disabled={readOnly}
                  options={[
                    { value: "ar", label: "العربية (Arabic)" },
                    { value: "en", label: "English (US)" },
                    { value: "fr", label: "Français (French)" },
                  ]}
                />
              </div>

            </div>
          </motion.div>
        )}

        {activeTab === "channels" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

            {/* Advanced Toggle Card */}
            <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-[var(--app-text)]">{isAr ? "تخصيص القنوات المتقدم" : "Advanced Channel Mapping"}</h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  {isAr ? "تفعيل هذا الخيار يتيح لك تحديد قناة استقبال مخصصة لكل حدث فردي (مثلاً قناة خاصة لعمليات حذف الرسائل فقط)." : "Allows setting a custom logging channel for each individual event type."}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={showAdvancedChannels} onCheckedChange={(checked) => setSettings({ ...settings, showAdvancedChannels: checked })} />
                <span className="font-bold text-sm text-[var(--app-text)]">
                  {showAdvancedChannels ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Inactive")}
                </span>
              </div>
            </div>

            <p className="text-sm text-[var(--app-muted)]">{t.channels.desc}</p>

            {showAdvancedChannels ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {Object.keys(t.events).filter(k => k !== "desc").map((eventKey) => {
                  const isConfigured = !!settings.channels[eventKey];
                  return (
                    <div
                      key={eventKey}
                      className={`p-5 rounded-2xl border bg-[var(--app-surface)] space-y-4 transition-colors ${isConfigured ? "border-[#E8380D]/30" : "border-[var(--app-border)]"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-[var(--app-text)] text-sm">{t.events[eventKey as keyof typeof t.events]}</h3>
                          <p className="text-xs text-[var(--app-muted)] mt-1 leading-relaxed">
                            {isAr ? `تحديد قناة خاصة بحدث ${t.events[eventKey as keyof typeof t.events]}` : `Channel override for ${t.events[eventKey as keyof typeof t.events]} event`}
                          </p>
                        </div>
                        {isConfigured && (
                          <span className="flex-shrink-0 mt-0.5 px-2 py-0.5 rounded-full bg-[#E8380D]/10 text-[#E8380D] text-[10px] font-bold">
                            {isAr ? "مخصص" : "Custom"}
                          </span>
                        )}
                      </div>
                      <CustomSelect
                        isAr={isAr}
                        value={settings.channels[eventKey] || ""}
                        onChange={(val) => handleChannelTarget(eventKey, val)}
                        disabled={readOnly}
                        options={buildChannelOptions(isAr ? "➔ استخدام إعداد الفئة الافتراضي" : "➔ Fallback to category channel")}
                        searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(Object.keys(t.channels) as Array<keyof typeof t.channels>).filter(k => k !== "desc").map((category) => {
                  const isConfigured = !!settings.channels[category];
                  return (
                    <div
                      key={category}
                      className={`p-5 rounded-2xl border bg-[var(--app-surface)] space-y-4 transition-colors ${isConfigured ? "border-[#E8380D]/30" : "border-[var(--app-border)]"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-[var(--app-text)] text-sm">{t.channels[category]}</h3>
                          <p className="text-xs text-[var(--app-muted)] mt-1 leading-relaxed">{t.channels[`${category}Desc` as keyof typeof t.channels]}</p>
                        </div>
                        <span
                          className={`flex-shrink-0 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${isConfigured ? "bg-[#2ECC71]/10 text-[#2ECC71]" : "bg-[var(--app-border)] text-[var(--app-muted)]"
                            }`}
                        >
                          {isConfigured ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Off")}
                        </span>
                      </div>
                      <CustomSelect
                        isAr={isAr}
                        value={settings.channels[category] || ""}
                        onChange={(val) => handleChannelTarget(category, val)}
                        disabled={readOnly}
                        options={buildChannelOptions(isAr ? "معطل (لا توجد قناة)" : "Disabled (No Channel)", true)}
                        searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>

        )}

        {activeTab === "events" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <p className="text-sm text-[var(--app-muted)]">{t.events.desc}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

              {Object.keys(t.events).filter(k => k !== "desc").map((eventKey) => (
                <div
                  key={eventKey}
                  onClick={() => handleToggleEvent(eventKey)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between select-none ${settings.events[eventKey]
                      ? "border-[#E8380D] bg-[rgba(232,56,13,0.06)]"
                      : "border-[var(--app-border)] bg-[var(--app-surface)] opacity-70"
                    }`}
                >
                  <span className="font-bold text-sm text-[var(--app-text)]">
                    {t.events[eventKey as keyof typeof t.events]}
                  </span>
                  <Switch
                    checked={settings.events[eventKey]}
                    onCheckedChange={() => { }} // Switched by parent div click
                    disabled={readOnly}
                  />
                </div>
              ))}

            </div>
          </motion.div>
        )}

        {activeTab === "ignores" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Ignored Channels Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-4">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">
                    <ListFilter className="w-5 h-5 text-[#E8380D]" />
                    {t.ignores.channels}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-1">{t.ignores.channelsDesc}</p>
                </div>

                {/* Chip Container */}
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-[var(--app-surface-hover)] border border-[var(--app-border)]">
                  {settings.ignoredChannels.map((cId: string) => {
                    const chan = channels.find(c => c.id === cId);
                    return (
                      <span key={cId} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-[var(--app-border)] text-[var(--app-text)]">
                        # {chan ? chan.name : cId}
                        {!readOnly && (
                          <button
                            onClick={() => {
                              const filtered = settings.ignoredChannels.filter((c: string) => c !== cId);
                              setSettings({ ...settings, ignoredChannels: filtered });
                            }}
                            className="text-[#E8380D] hover:text-red-500 font-extrabold ml-1.5"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>

                {/* Add selector */}
                {!readOnly && (
                  <CustomSelect
                    isAr={isAr}
                    value=""
                    placeholder={t.ignores.addChannel}
                    onChange={(val) => {
                      if (!val) return;
                      if (!settings.ignoredChannels.includes(val)) {
                        setSettings({ ...settings, ignoredChannels: [...settings.ignoredChannels, val] });
                      }
                    }}
                    options={channels
                      .filter((c) => !settings.ignoredChannels.includes(c.id))
                      .map((c) => ({
                        value: c.id,
                        label: `# ${c.name}`,
                        icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />,
                      }))}
                    emptyLabel={isAr ? "كل القنوات مضافة بالفعل" : "All channels already added"}
                    searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
                  />
                )}
              </div>

              {/* Ignored Roles Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-4">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#E8380D]" />
                    {t.ignores.roles}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-1">{t.ignores.rolesDesc}</p>
                </div>

                {/* Chip Container */}
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-[var(--app-surface-hover)] border border-[var(--app-border)]">
                  {settings.ignoredRoles.map((rId: string) => {
                    const role = roles.find(r => r.id === rId);
                    return (
                      <span key={rId} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-[var(--app-border)] text-[var(--app-text)]">
                        @{role ? role.name : rId}
                        {!readOnly && (
                          <button
                            onClick={() => {
                              const filtered = settings.ignoredRoles.filter((r: string) => r !== rId);
                              setSettings({ ...settings, ignoredRoles: filtered });
                            }}
                            className="text-[#E8380D] hover:text-red-500 font-extrabold ml-1.5"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>

                {/* Add selector */}
                {!readOnly && (
                  <CustomSelect
                    isAr={isAr}
                    value=""
                    placeholder={t.ignores.addRole}
                    onChange={(val) => {
                      if (!val) return;
                      if (!settings.ignoredRoles.includes(val)) {
                        setSettings({ ...settings, ignoredRoles: [...settings.ignoredRoles, val] });
                      }
                    }}
                    options={roles
                      .filter((r) => !settings.ignoredRoles.includes(r.id) && r.name !== "@everyone")
                      .map((r) => ({
                        value: r.id,
                        label: `@${r.name}`,
                        icon: (
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: r.color ? `#${r.color.toString(16).padStart(6, "0")}` : "var(--app-muted)" }}
                          />
                        ),
                      }))}
                    emptyLabel={isAr ? "كل الرتب مضافة بالفعل" : "All roles already added"}
                    searchPlaceholder={isAr ? "بحث عن رتبة..." : "Search roles..."}
                  />
                )}
              </div>

            </div>
          </motion.div>
        )}

        {activeTab === "presets" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <p className="text-sm text-[var(--app-muted)]">{t.presets.desc}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Gaming Preset */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between h-[180px]">
                <div>
                  <h3 className="font-bold text-[var(--app-text)]">{t.presets.gaming}</h3>
                  <p className="text-xs text-[var(--app-muted)] mt-2">{t.presets.gamingDesc}</p>
                </div>
                <Button
                  onClick={() => {
                    const gaming = {
                      ...settings,
                      ignoreBots: true,
                      webhookMode: false,
                      embedStyle: "modern",
                      verbosity: "standard",
                      events: {
                        ...settings.events,
                        memberJoin: true,
                        memberLeave: true,
                        memberBan: true,
                        memberTimeout: true,
                        voiceJoin: true,
                        voiceLeave: true,
                        voiceMove: true,
                        automodLog: true,
                        messageDelete: false,
                        messageEdit: false,
                      }
                    };
                    setSettings(gaming);
                    toast({ title: "Gaming preset loaded", description: "Click Save Settings to apply." });
                  }}
                  disabled={readOnly}
                  className="bg-[#E8380D] text-white hover:bg-[#c62f0a] rounded-xl font-bold w-full"
                >
                  Apply Profile
                </Button>
              </div>

              {/* Community Preset */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between h-[180px]">
                <div>
                  <h3 className="font-bold text-[var(--app-text)]">{t.presets.community}</h3>
                  <p className="text-xs text-[var(--app-muted)] mt-2">{t.presets.communityDesc}</p>
                </div>
                <Button
                  onClick={() => {
                    const community = {
                      ...settings,
                      ignoreBots: true,
                      webhookMode: true,
                      embedStyle: "modern",
                      verbosity: "standard",
                      events: {
                        ...settings.events,
                        memberJoin: true,
                        memberLeave: true,
                        memberBan: true,
                        memberUnban: true,
                        memberTimeout: true,
                        messageDelete: true,
                        messageEdit: true,
                        messageDeleteBulk: true,
                        voiceJoin: true,
                        voiceLeave: true,
                        voiceMove: true,
                        automodLog: true,
                      }
                    };
                    setSettings(community);
                    toast({ title: "Community preset loaded", description: "Click Save Settings to apply." });
                  }}
                  disabled={readOnly}
                  className="bg-[#E8380D] text-white hover:bg-[#c62f0a] rounded-xl font-bold w-full"
                >
                  Apply Profile
                </Button>
              </div>

            </div>
          </motion.div>
        )}

        {activeTab === "health" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

              {/* Connection Diagnostics Card */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between h-[160px]">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">
                    <HeartPulse className="w-5 h-5 text-[#2ECC71]" />
                    {t.health.statusOk}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-2">All background processors are connected and active.</p>
                </div>
                <Button
                  onClick={triggerTestLog}
                  disabled={isTesting || readOnly}
                  className="bg-[#E8380D] text-white hover:bg-[#c62f0a] rounded-xl font-bold w-full flex items-center justify-center gap-2"
                >
                  {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  {t.health.sendTest}
                </Button>
              </div>

              {/* Configuration Export */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between h-[160px]">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">
                    <FileDown className="w-5 h-5 text-blue-500" />
                    {t.health.export}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-2">{t.health.exportDesc}</p>
                </div>
                <Button
                  onClick={handleExport}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold w-full"
                >
                  Download Settings JSON
                </Button>
              </div>

              {/* Configuration Import */}
              <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between h-[160px]">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">
                    <FileUp className="w-5 h-5 text-purple-500" />
                    {t.health.import}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-2">{t.health.importDesc}</p>
                </div>
                <div className="relative">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImport}
                    disabled={readOnly}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <Button
                    disabled={readOnly}
                    className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold w-full"
                  >
                    Select JSON File
                  </Button>
                </div>
              </div>

            </div>

            {/* Warning Flags */}
            {healthStatus?.warnings && healthStatus.warnings.length > 0 && (
              <div className="p-5 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 space-y-3">
                <h4 className="font-bold text-yellow-500 flex items-center gap-2 text-sm">
                  <AlertTriangle className="w-5 h-5" />
                  {t.health.warnings}
                </h4>
                <ul className="list-disc list-inside text-xs text-[var(--app-text)] space-y-1.5">
                  {healthStatus.warnings.map((w: string, idx: number) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Floating Save Bar */}
      {!readOnly && (
        <div className="flex justify-end gap-3 border-t border-[var(--app-border)] pt-6 mt-6">
          <Button
            onClick={() => handleSave()}
            disabled={isSaving}
            className="bg-[#E8380D] hover:bg-[#c62f0a] text-white rounded-xl font-bold px-6 py-2.5 transition-all text-sm"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {t.saveBtn}
          </Button>
        </div>
      )}
    </div>
  );
}