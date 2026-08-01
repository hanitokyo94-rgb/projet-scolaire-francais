import { UserCheck, UserX, MessageSquare, AlertCircle } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { Switch } from "@/components/ui/switch";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { MultiRolePicker } from "./RolePicker";
import { PLACEHOLDERS } from "../constants";
export function PanelActionsSettings({
  activePanel,
  updateActivePanel,
  roles,
  isAr,
  readOnly,
  labelCls,
  O,
  t,
}: any) {
  return (
    <SectionCard
      icon={<UserCheck className="w-3.5 h-3.5" />}
      iconColor={O}
      title={t("accept_reject_actions")}
    >
      {" "}
      <div className="space-y-5">
        {" "}
        <div>
          {" "}
          <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5 mb-3">
            {" "}
            <UserCheck className="w-3.5 h-3.5" /> {t("on_accept")}{" "}
          </p>{" "}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {" "}
            <MultiRolePicker
              label={t("add_roles_on_accept")}
              roles={roles}
              selected={activePanel.addRolesOnAccept}
              onChange={(ids: string[]) =>
                updateActivePanel("addRolesOnAccept", ids)
              }
              variant="green"
              isAr={isAr}
              readOnly={readOnly}
            />{" "}
            <MultiRolePicker
              label={t("remove_roles_on_accept")}
              roles={roles}
              selected={activePanel.removeRolesOnAccept}
              onChange={(ids: string[]) =>
                updateActivePanel("removeRolesOnAccept", ids)
              }
              variant="muted"
              isAr={isAr}
              readOnly={readOnly}
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="border-t border-card-border" />{" "}
        <div>
          {" "}
          <p className="text-[11px] font-bold text-red-400 flex items-center gap-1.5 mb-3">
            {" "}
            <UserX className="w-3.5 h-3.5" /> {t("on_reject")}{" "}
          </p>{" "}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {" "}
            <MultiRolePicker
              label={t("add_roles_on_reject")}
              desc={t("eg_already_applied")}
              roles={roles}
              selected={activePanel.addRolesOnReject}
              onChange={(ids: string[]) =>
                updateActivePanel("addRolesOnReject", ids)
              }
              variant="red"
              isAr={isAr}
              readOnly={readOnly}
            />{" "}
            <div className="space-y-2">
              {" "}
              <label className="text-[11px] font-semibold text-foreground block">
                {" "}
                {t("reapply_restrictions")}{" "}
              </label>{" "}
              <div
                className="flex items-center justify-between px-4 py-3 rounded-xl border border-card-border bg-secondary cursor-pointer hover:bg-secondary/80 transition-colors"
                onClick={() =>
                  updateActivePanel(
                    "blockAfterAccept",
                    !activePanel.blockAfterAccept,
                  )
                }
              >
                {" "}
                <div>
                  {" "}
                  <p className="text-sm font-medium text-foreground">
                    {" "}
                    {t("block_after_accept")}{" "}
                  </p>{" "}
                  <p className="text-[10px] text-muted-foreground">
                    {" "}
                    {t("accepted_cant_reapply")}{" "}
                  </p>{" "}
                </div>{" "}
                <Switch
                  checked={activePanel.blockAfterAccept}
                  onCheckedChange={(val: boolean) =>
                    updateActivePanel("blockAfterAccept", val)
                  }
                  className="data-[state=checked]:bg-orange-500"
                  onClick={(e: any) => e.stopPropagation()}
                />{" "}
              </div>{" "}
              <div
                className="flex items-center justify-between px-4 py-3 rounded-xl border border-card-border bg-secondary cursor-pointer hover:bg-secondary/80 transition-colors"
                onClick={() =>
                  updateActivePanel(
                    "blockAfterReject",
                    !activePanel.blockAfterReject,
                  )
                }
              >
                {" "}
                <div>
                  {" "}
                  <p className="text-sm font-medium text-foreground">
                    {" "}
                    {t("block_after_reject")}{" "}
                  </p>{" "}
                  <p className="text-[10px] text-muted-foreground">
                    {" "}
                    {t("rejected_cant_reapply")}{" "}
                  </p>{" "}
                </div>{" "}
                <Switch
                  checked={activePanel.blockAfterReject}
                  onCheckedChange={(val: boolean) =>
                    updateActivePanel("blockAfterReject", val)
                  }
                  className="data-[state=checked]:bg-orange-500"
                  onClick={(e: any) => e.stopPropagation()}
                />{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <div className="border-t border-card-border" />{" "}
        <div>
          {" "}
          <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5 mb-3">
            {" "}
            <MessageSquare className="w-3.5 h-3.5" />{" "}
            {t("member_dm_notifications")}{" "}
          </p>{" "}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {" "}
            <div>
              {" "}
              <label className={labelCls}>{t("acceptance_dm")}</label>{" "}
              <SmartTextarea
                value={activePanel.dmMessageOnAccept}
                onChange={(val: string) =>
                  updateActivePanel("dmMessageOnAccept", val)
                }
                placeholder={t("congrats_your_panel_application")}
                rows={3}
                placeholders={PLACEHOLDERS}
                isAr={isAr}
              />{" "}
            </div>{" "}
            <div>
              {" "}
              <label className={labelCls}>{t("rejection_dm")}</label>{" "}
              <SmartTextarea
                value={activePanel.dmMessageOnReject}
                onChange={(val: string) =>
                  updateActivePanel("dmMessageOnReject", val)
                }
                placeholder={t("sorry_your_panel_application")}
                rows={3}
                placeholders={PLACEHOLDERS}
                isAr={isAr}
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex items-center gap-2 flex-wrap mt-3 p-3 rounded-xl bg-secondary border border-card-border">
            {" "}
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground" />{" "}
            <span className="text-[10px] text-muted-foreground">
              {" "}
              {t("available_placeholders")}{" "}
            </span>{" "}
            {PLACEHOLDERS.map((ph: any) => (
              <code
                key={ph.value}
                className="text-[10px] px-1.5 py-0.5 rounded font-mono cursor-default"
                style={{
                  background: `${O}12`,
                  color: O,
                  border: `1px solid ${O}22`,
                }}
              >
                {" "}
                {ph.value}{" "}
              </code>
            ))}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </SectionCard>
  );
}
