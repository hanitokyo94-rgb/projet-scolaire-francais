import { useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { CustomSelect } from "@/components/ui/custom-select";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { RuleModal, FieldGroup } from "./RuleModal";
import { ChannelMultiSelect, ChipInput, ExceptionsBlock } from "./fields";
import type { LineRule } from "../constants";

interface Entity { id: string; name: string }

export function LineRuleModal({ initial, channels, roles, onSave, onCancel }: {
  initial: LineRule;
  channels: Entity[];
  roles: Entity[];
  onSave: (rule: LineRule) => void;
  onCancel: () => void;
}) {
  const { isAr, _ } = useTranslation();
  const [rule, setRule] = useState<LineRule>(initial);
  const patch = (p: Partial<LineRule>) => setRule((r) => ({ ...r, ...p }));

  return (
    <RuleModal title={_("إعداد قاعدة الفاصل التلقائي", "Configure Auto Line Rule")} onCancel={onCancel} onSave={() => onSave(rule)}>
      <FieldGroup label={_("القنوات", "Channels")}>
        <ChannelMultiSelect channels={channels} value={rule.channels} onChange={(ids) => patch({ channels: ids })} />
      </FieldGroup>

      <FieldGroup label={_("نوع التشغيل", "Trigger Type")}>
        <CustomSelect
          value={rule.triggerType}
          searchable={false}
          onChange={(v) => patch({ triggerType: v as LineRule["triggerType"] })}
          options={[
            { value: "all", label: _("مع كل رسالة", "All Messages") },
            { value: "keyword", label: _("عند كتابة كلمة مفتاحية", "Keyword match") },
            { value: "counter", label: _("بعد عدد معين من الرسائل", "Counters") },
          ]}
        />
      </FieldGroup>

      {rule.triggerType === "keyword" && (
        <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
          <label className="text-xs font-bold text-[var(--app-text)]">{_("الكلمات المفتاحية", "Keywords")}</label>
          <ChipInput value={rule.keywords} onChange={(v) => patch({ keywords: v })} placeholder={_("اكتب الكلمة واضغط إضافة...", "Type and add...")} addLabel={_("إضافة", "Add")} />
          <p className="text-[10px] text-[var(--app-muted)]">{_("💡 ملاحظة: عند كتابة هذه الكلمة، سيتم حذف رسالة العضو وإرسال الفاصل بدلاً منها.", "💡 Tip: Matching message will be deleted, and replaced by the divider.")}</p>
        </div>
      )}

      {rule.triggerType === "counter" && (
        <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
          <label className="text-xs font-bold text-[var(--app-text)]">{_("أرسل بعد عدد رسائل يساوي:", "Send line after every X messages:")}</label>
          <Input type="number" value={rule.counterLimit} onChange={(e) => patch({ counterLimit: parseInt(e.target.value) || 20 })} placeholder="20" className="h-9 text-xs" />
        </div>
      )}

      <FieldGroup label={_("شكل الفاصل التلقائي", "Line Format")}>
        <CustomSelect
          value={rule.type}
          searchable={false}
          onChange={(v) => patch({ type: v as LineRule["type"] })}
          options={[
            { value: "text", label: _("نص عادي / رابط مباشر", "Simple Text / Direct Link") },
            { value: "embed", label: _("رسالة ايمبد (Embed)", "Rich Embed card") },
          ]}
        />
      </FieldGroup>

      {rule.type === "embed" ? (
        <div className="p-4 rounded-2xl bg-black/10 border border-white/5">
          <EmbedEditor
            value={{ content: "", authorName: "", title: rule.embedTitle || "", description: rule.embedDescription || "", color: rule.embedColor || "#5865F2", thumbnailUrl: "", imageUrl: rule.imageUrl || "", footerText: "", showTimestamp: false, fields: [], isComponentsV2: rule.isComponentsV2 !== false }}
            onChange={(v) => patch({ embedTitle: v.title || "", embedDescription: v.description || "", embedColor: v.color, imageUrl: v.imageUrl || "", isComponentsV2: v.isComponentsV2 })}
            config={{ isAr, botName: "Dorx Bot", showContent: false, showAuthor: false, showThumbnail: false, showImage: true, showFooter: false, showFields: false }}
          />
        </div>
      ) : (
        <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
          <SmartTextarea label={_("محتوى النص العادي", "Content Text")} value={rule.content} onChange={(val) => patch({ content: val })} placeholder={_("أدخل محتوى الفاصل أو الرابط هنا...", "Divider text...")} isAr={isAr} rows={2} />
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[var(--app-text)]">{_("رفع صورة أو GIF مرفقة", "Upload Image or GIF")}</label>
            <ImageUploader value={rule.imageUrl || ""} onChange={(val) => patch({ imageUrl: val })} isAr={isAr} />
          </div>
        </div>
      )}

      <ExceptionsBlock roles={roles} ignoredRoles={rule.ignoredRoles} ignoredMembers={rule.ignoredMembers} onRolesChange={(ids) => patch({ ignoredRoles: ids })} onMembersChange={(ids) => patch({ ignoredMembers: ids })} />
    </RuleModal>
  );
}
