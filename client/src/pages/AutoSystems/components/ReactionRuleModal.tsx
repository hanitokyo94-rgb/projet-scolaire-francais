import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { RuleModal, FieldGroup } from "./RuleModal";
import { ChannelMultiSelect, ChipInput, ExceptionsBlock } from "./fields";
import type { ReactionRule } from "../constants";
interface Entity {
  id: string;
  name: string;
}
function renderEmoji(e: string) {
  const m = e.match(/<a?:\w+:(\d+)>/);
  if (m)
    return (
      <img
        src={`https://cdn.discordapp.com/emojis/${m[1]}.${e.startsWith("<a:") ? "gif" : "png"}`}
        alt=""
        className="w-5 h-5"
      />
    );
  return <span className="text-lg leading-none">{e}</span>;
}
export function ReactionRuleModal({
  initial,
  channels,
  roles,
  guildId,
  onSave,
  onCancel,
}: {
  initial: ReactionRule;
  channels: Entity[];
  roles: Entity[];
  guildId: string;
  onSave: (rule: ReactionRule) => void;
  onCancel: () => void;
}) {
  const { isAr, t } = useTranslation();
  const [rule, setRule] = useState<ReactionRule>(initial);
  const patch = (p: Partial<ReactionRule>) => setRule((r) => ({ ...r, ...p }));
  const addEmoji = (e: string) => {
    if (!rule.emojis.includes(e)) patch({ emojis: [...rule.emojis, e] });
  };
  return (
    <RuleModal
      title={t("configure_auto_reaction_rule")}
      onCancel={onCancel}
      onSave={() => onSave(rule)}
    >
      {" "}
      <FieldGroup label={t("channels")}>
        {" "}
        <ChannelMultiSelect
          channels={channels}
          value={rule.channels}
          onChange={(ids) => patch({ channels: ids })}
        />{" "}
      </FieldGroup>{" "}
      <FieldGroup label={t("emojis")}>
        {" "}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-black/25 border border-white/5 min-h-[48px]">
          {" "}
          {rule.emojis.map((e) => (
            <span
              key={e}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10"
            >
              {" "}
              {renderEmoji(e)}{" "}
              <button
                type="button"
                onClick={() =>
                  patch({ emojis: rule.emojis.filter((x) => x !== e) })
                }
                className="text-red-400 hover:text-red-500 cursor-pointer"
              >
                {" "}
                <X className="w-3 h-3" />{" "}
              </button>{" "}
            </span>
          ))}{" "}
          <EmojiPicker
            guildId={guildId}
            onSelect={addEmoji}
            isAr={isAr}
            placeholderText={t("add_emoji_1")}
          />{" "}
        </div>{" "}
      </FieldGroup>{" "}
      <FieldGroup label={t("trigger_type")}>
        {" "}
        <CustomSelect
          value={rule.triggerType}
          searchable={false}
          onChange={(v) =>
            patch({ triggerType: v as ReactionRule["triggerType"] })
          }
          options={[
            { value: "all", label: t("all_messages") },
            { value: "keyword", label: t("keyword_match") },
          ]}
        />{" "}
      </FieldGroup>{" "}
      {rule.triggerType === "keyword" && (
        <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
          {" "}
          <label className="text-xs font-bold text-foreground">
            {t("keywords")}
          </label>{" "}
          <ChipInput
            value={rule.keywords}
            onChange={(v) => patch({ keywords: v })}
            placeholder={t("type_and_add")}
            addLabel={t("add_1")}
          />{" "}
        </div>
      )}{" "}
      <ExceptionsBlock
        roles={roles}
        ignoredRoles={rule.ignoredRoles}
        ignoredMembers={rule.ignoredMembers}
        onRolesChange={(ids) => patch({ ignoredRoles: ids })}
        onMembersChange={(ids) => patch({ ignoredMembers: ids })}
      />{" "}
    </RuleModal>
  );
}
