import { useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { CustomSelect } from "@/components/ui/custom-select";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { RuleModal, FieldGroup } from "./RuleModal";
import { ChannelMultiSelect, ChipInput, ExceptionsBlock, TargetRolesBlock } from "./fields";
import type { LineRule } from "../constants";
interface Entity {
  id: string;
  name: string;
}
export function LineRuleModal({
  initial,
  channels,
  roles,
  onSave,
  onCancel,
}: {
  initial: LineRule;
  channels: Entity[];
  roles: Entity[];
  onSave: (rule: LineRule) => void;
  onCancel: () => void;
}) {
  const { isAr, t } = useTranslation();
  const [rule, setRule] = useState<LineRule>(initial);
  const patch = (p: Partial<LineRule>) => setRule((r) => ({ ...r, ...p }));
  return (
    <RuleModal
      title={t("configure_auto_line_rule")}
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
      <FieldGroup label={t("trigger_type")}>
        {" "}
        <CustomSelect
          value={rule.triggerType}
          searchable={false}
          onChange={(v) => patch({ triggerType: v as LineRule["triggerType"] })}
          options={[
            { value: "all", label: t("all_messages") },
            { value: "keyword", label: t("keyword_match") },
            { value: "counter", label: t("counters") },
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
          <p className="text-[10px] text-muted-foreground">
            {t("tip_matching_message_will")}
          </p>{" "}
        </div>
      )}{" "}
      {rule.triggerType === "counter" && (
        <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
          {" "}
          <label className="text-xs font-bold text-foreground">
            {t("send_line_after_every")}
          </label>{" "}
          <Input
            type="number"
            value={rule.counterLimit}
            onChange={(e) =>
              patch({ counterLimit: parseInt(e.target.value) || 20 })
            }
            placeholder="20"
            className="h-9 text-xs"
          />{" "}
        </div>
      )}{" "}
      <FieldGroup label={t("line_format")}>
        {" "}
        <CustomSelect
          value={rule.type}
          searchable={false}
          onChange={(v) => patch({ type: v as LineRule["type"] })}
          options={[
            { value: "text", label: t("simple_text_direct_link") },
            { value: "embed", label: t("rich_embed_card") },
          ]}
        />{" "}
      </FieldGroup>{" "}
      {rule.type === "embed" ? (
        <div className="p-4 rounded-2xl bg-black/10 border border-white/5">
          {" "}
          <EmbedEditor
            value={{
              content: "",
              authorName: "",
              title: rule.embedTitle || "",
              description: rule.embedDescription || "",
              color: rule.embedColor || "#5865F2",
              thumbnailUrl: "",
              imageUrl: rule.imageUrl || "",
              footerText: "",
              showTimestamp: false,
              fields: [],
              isComponentsV2: rule.isComponentsV2 !== false,
              componentsV2: rule.componentsV2,
            }}
            onChange={(v) =>
              patch({
                embedTitle: v.title || "",
                embedDescription: v.description || "",
                embedColor: v.color,
                imageUrl: v.imageUrl || "",
                isComponentsV2: v.isComponentsV2,
                componentsV2: v.componentsV2,
              })
            }
            config={{
              isAr,
              botName: "Dorx Bot",
              showContent: false,
              showAuthor: false,
              showThumbnail: false,
              showImage: true,
              showFooter: false,
              showFields: false,
            }}
            supportedModes={["classic", "v2"]}
          />{" "}
        </div>
      ) : (
        <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
          {" "}
          <SmartTextarea
            label={t("content_text")}
            value={rule.content}
            onChange={(val) => patch({ content: val })}
            placeholder={t("divider_text")}
            isAr={isAr}
            rows={2}
          />{" "}
          <div className="space-y-1.5">
            {" "}
            <label className="text-[11px] font-bold text-foreground">
              {t("upload_image_or_gif")}
            </label>{" "}
            <ImageUploader
              value={rule.imageUrl || ""}
              onChange={(val) => patch({ imageUrl: val })}
            />{" "}
          </div>{" "}
        </div>
      )}{" "}
      <TargetRolesBlock
        roles={roles}
        targetRoles={rule.targetRoles || []}
        onChange={(ids) => patch({ targetRoles: ids })}
      />{" "}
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
