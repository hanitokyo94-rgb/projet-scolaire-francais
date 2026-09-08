import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, type LucideIcon } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Ban, Mail, ScrollText, UserMinus, UserPlus } from "@/components/ui/glass-icons";
import { CustomSelect } from "@/components/ui/custom-select";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { useTranslation } from "@/hooks/use-translation";
import { MultiRolePicker } from "../../shared/RolePicker";
import { ACTION_KINDS, ACTION_SHAPE, PLACEHOLDERS, newAction } from "../../../constants";
import { BRAND, brandAlpha, fieldLabel, ghostIconButton } from "../../../styles";
import type { ActionKind, Entity, PanelAction } from "../../../types";

const ACTION_ICONS: Record<ActionKind, LucideIcon> = {
  add_role: UserPlus,
  remove_role: UserMinus,
  send_dm: Mail,
  log_channel: ScrollText,
  block_reapply: Ban,
};

const ACTION_LABEL_KEYS: Record<ActionKind, string> = {
  add_role: "app_action_add_role",
  remove_role: "app_action_remove_role",
  send_dm: "app_action_send_dm",
  log_channel: "app_action_log_channel",
  block_reapply: "app_action_block_reapply",
};

interface ActionListProps {
  actions: PanelAction[];
  onChange: (next: PanelAction[]) => void;
  roles: Entity[];
  channels: Entity[];
  readOnly: boolean;
}

/**
 * Editor for one workflow stage's action list. Every kind offered here is one
 * the bot actually executes — the shape of each row is driven by `ACTION_SHAPE`,
 * so adding a kind to the shared schema surfaces the right fields here without
 * touching this file's JSX.
 */
export function ActionList({
  actions,
  onChange,
  roles,
  channels,
  readOnly,
}: ActionListProps) {
  const { t, isAr } = useTranslation();
  const [adding, setAdding] = useState(false);

  const update = <K extends keyof PanelAction>(id: string, key: K, value: PanelAction[K]) =>
    onChange(actions.map((a) => (a.id === id ? { ...a, [key]: value } : a)));

  const add = (kind: ActionKind) => {
    setAdding(false);
    onChange([...actions, newAction(kind)]);
  };

  return (
    <div className="space-y-2.5">
      {actions.length === 0 && !adding ? (
        <p className="py-6 text-center text-[11px] text-muted-foreground rounded-xl bg-secondary border border-dashed border-card-border">
          {t("app_no_actions_yet")}
        </p>
      ) : (
        <AnimatePresence initial={false}>
          {actions.map((a) => {
            const Icon = ACTION_ICONS[a.kind];
            const shape = ACTION_SHAPE[a.kind];
            return (
              <motion.div
                key={a.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="p-3 rounded-xl bg-secondary border border-card-border space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: brandAlpha(0.12), color: BRAND }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <p className="flex-1 min-w-0 text-sm font-semibold text-foreground">
                    {t(ACTION_LABEL_KEYS[a.kind])}
                  </p>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onChange(actions.filter((x) => x.id !== a.id))}
                      className={`${ghostIconButton} text-red-400 hover:bg-red-500/10 hover:text-red-400`}
                      aria-label={t("delete")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {shape.roles && (
                  <MultiRolePicker
                    label={t("roles")}
                    roles={roles}
                    selected={a.roleIds}
                    onChange={(ids) => update(a.id, "roleIds", ids)}
                    variant={a.kind === "remove_role" ? "red" : "green"}
                    readOnly={readOnly}
                  />
                )}

                {shape.message && (
                  <div>
                    <label className={fieldLabel}>{t("message")}</label>
                    <SmartTextarea
                      value={a.message}
                      onChange={(val: string) => update(a.id, "message", val)}
                      placeholder={t("app_action_dm_placeholder")}
                      rows={2}
                      placeholders={PLACEHOLDERS}
                      isAr={isAr}
                    />
                  </div>
                )}

                {shape.channel && (
                  <div>
                    <label className={fieldLabel}>{t("log_channel")}</label>
                    <CustomSelect
                      value={a.channelId}
                      onChange={(val) => update(a.id, "channelId", val)}
                      placeholder={t("select_channel")}
                      disabled={readOnly}
                      options={channels.map((c) => ({ value: c.id, label: `# ${c.name}` }))}
                    />
                  </div>
                )}

                {a.kind === "block_reapply" && (
                  <p className="text-[10px] text-muted-foreground">
                    {t("app_action_block_reapply_hint")}
                  </p>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      )}

      {!readOnly &&
        (adding ? (
          <CustomSelect
            value=""
            onChange={(val) => add(val as ActionKind)}
            placeholder={t("app_add_action")}
            searchable={false}
            options={ACTION_KINDS.map((k) => {
              const Icon = ACTION_ICONS[k];
              return {
                value: k,
                label: t(ACTION_LABEL_KEYS[k]),
                icon: <Icon className="w-3.5 h-3.5" />,
              };
            })}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground border border-dashed border-card-border hover:border-[hsl(var(--brand)/0.4)] hover:text-foreground transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> {t("app_add_action")}
          </button>
        ))}
    </div>
  );
}
