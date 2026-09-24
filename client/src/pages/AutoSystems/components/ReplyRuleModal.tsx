import { useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { CustomSelect } from "@/components/ui/custom-select";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { Switch } from "@/components/ui/switch";
import { RuleModal, FieldGroup } from "./RuleModal";
import { ChannelMultiSelect, ChipInput, ExceptionsBlock, TargetRolesBlock } from "./fields";
import type { ReplyRule } from "../constants";
import { useGate } from "@/hooks/use-premium-gates";
import droxGold from "@/pages/drox-butterfly-gold.png";

interface Entity { id: string; name: string }

export function ReplyRuleModal({ initial, channels, roles, onSave, onCancel }: {
  initial: ReplyRule;
  channels: Entity[];
  roles: Entity[];
  onSave: (rule: ReplyRule) => void;
  onCancel: () => void;
}) {
  const { isAr, _ } = useTranslation();
  const [rule, setRule] = useState<ReplyRule>(initial);
  const patch = (p: Partial<ReplyRule>) => setRule((r) => ({ ...r, ...p }));
  // Pro gating (admin override only, dormant while mode stays "default"):
  // - "الرد على الخاص (DM)": only the DM choice of the reply destination freezes;
  // - "مطابقة Regex": only the regex choice of the match type freezes.
  // The options live inside CustomSelect's portal dropdown, so a single choice
  // cannot be JSX-wrapped — freezing uses the picker's per-option disabled
  // support + the static golden butterfly (span.pro-gold-icon, same marker as
  // the Welcome SubTab icon), keeping sibling options selectable.
  const { locked: replyDmLocked } = useGate("autosystems", "autosystems.replyDm");
  const { locked: regexLocked } = useGate("autosystems", "autosystems.regex");

  return (
    <RuleModal title={_("إعداد قاعدة الرد التلقائي", "Configure Auto Reply Rule")} onCancel={onCancel} onSave={() => onSave(rule)}>
      <FieldGroup label={_("القنوات", "Channels")}>
        <ChannelMultiSelect channels={channels} value={rule.channels} onChange={(ids) => patch({ channels: ids })} />
      </FieldGroup>

      <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
        <label className="text-xs font-bold text-foreground">{_("الكلمات المفتاحية المشغّلة", "Trigger Keywords")}</label>
        <ChipInput value={rule.keywords} onChange={(v) => patch({ keywords: v })} placeholder={_("اكتب الكلمة واضغط إضافة...", "Type and add...")} addLabel={_("إضافة", "Add")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FieldGroup label={_("نوع المطابقة", "Match Type")}>
          <CustomSelect
            value={rule.matchType}
            searchable={false}
            onChange={(v) => patch({ matchType: v as ReplyRule["matchType"] })}
            options={[
              { value: "contains", label: _("يحتوي على", "Contains") },
              { value: "exact", label: _("مطابقة تامة", "Exact match") },
              {
                value: "regex",
                label: _("تعبير نمطي (Regex)", "Regex"),
                disabled: regexLocked,
                icon: regexLocked ? (
                  <span className="pro-gold-icon" aria-label="Premium only">
                    <img src={droxGold} alt="" aria-hidden className="pro-gold-img" style={{ width: 11, height: 11 }} draggable={false} />
                  </span>
                ) : undefined,
              },
            ]}
          />
        </FieldGroup>
        <FieldGroup label={_("مكان الرد", "Reply Destination")}>
          <CustomSelect
            value={rule.replyType}
            searchable={false}
            onChange={(v) => patch({ replyType: v as ReplyRule["replyType"] })}
            options={[
              { value: "channel", label: _("في نفس القناة", "Same Channel") },
              {
                value: "dm",
                label: _("رسالة خاصة (DM)", "Direct Message"),
                disabled: replyDmLocked,
                icon: replyDmLocked ? (
                  <span className="pro-gold-icon" aria-label="Premium only">
                    <img src={droxGold} alt="" aria-hidden className="pro-gold-img" style={{ width: 11, height: 11 }} draggable={false} />
                  </span>
                ) : undefined,
              },
            ]}
          />
        </FieldGroup>
      </div>

      <FieldGroup label={_("شكل الرد", "Reply Format")}>
        <CustomSelect
          value={rule.type}
          searchable={false}
          onChange={(v) => patch({ type: v as ReplyRule["type"] })}
          options={[
            { value: "text", label: _("نص عادي", "Simple Text") },
            { value: "embed", label: _("رسالة ايمبد (Embed)", "Rich Embed card") },
          ]}
        />
      </FieldGroup>

      {rule.type === "embed" ? (
        <div className="p-4 rounded-2xl bg-black/10 border border-white/5">
          <EmbedEditor
            value={{ content: "", authorName: "", title: rule.embedTitle || "", description: rule.embedDescription || "", color: rule.embedColor || "#5865F2", thumbnailUrl: "", imageUrl: rule.imageUrl || "", footerText: "", showTimestamp: false, fields: [], isComponentsV2: rule.isComponentsV2 !== false, componentsV2: rule.componentsV2 }}
            onChange={(v) => patch({ embedTitle: v.title || "", embedDescription: v.description || "", embedColor: v.color, imageUrl: v.imageUrl || "", isComponentsV2: v.isComponentsV2, componentsV2: v.componentsV2 })}
            config={{ isAr, botName: "Dorx Bot", showContent: false, showAuthor: false, showThumbnail: false, showImage: true, showFooter: false, showFields: false }}
            supportedModes={["classic", "v2"]}
          />
        </div>
      ) : (
        <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
          <SmartTextarea label={_("محتوى الرد", "Reply Text")} value={rule.content} onChange={(val) => patch({ content: val })} placeholder={_("أدخل نص الرد هنا...", "Reply text...")} isAr={isAr} rows={2} />
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-foreground">{_("رفع صورة أو GIF مرفقة", "Upload Image or GIF")}</label>
            <ImageUploader value={rule.imageUrl || ""} onChange={(val) => patch({ imageUrl: val })} />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between p-3 rounded-xl bg-black/10 border border-white/5">
        <div>
          <p className="text-xs font-bold text-foreground">{_("حذف رسالة المشغّل", "Delete Trigger Message")}</p>
          <p className="text-[10px] text-muted-foreground">{_("سيتم حذف رسالة العضو بعد الرد عليها.", "The member's message will be deleted after replying.")}</p>
        </div>
        <Switch checked={rule.deleteTrigger} onCheckedChange={(v) => patch({ deleteTrigger: v })} />
      </div>

      <TargetRolesBlock roles={roles} targetRoles={rule.targetRoles || []} onChange={(ids) => patch({ targetRoles: ids })} />

      <ExceptionsBlock roles={roles} ignoredRoles={rule.ignoredRoles} ignoredMembers={rule.ignoredMembers} onRolesChange={(ids) => patch({ ignoredRoles: ids })} onMembersChange={(ids) => patch({ ignoredMembers: ids })} />
    </RuleModal>
  );
}
