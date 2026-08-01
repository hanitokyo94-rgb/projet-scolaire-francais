import { Trash2, Users, X } from "lucide-react";
import { AppColors } from "@/lib/use-app-theme";
import { Assignment, Role } from "../types";
import { ModalShell } from "./ModalShell";
import { BRAND_ORANGE } from "@/lib/brand";
export function AssignmentList({
  role,
  roleAssigns,
  members,
  discordRoles,
  isAr,
  colors,
  onClose,
  removeAssignment,
}: {
  role: Role;
  roleAssigns: Assignment[];
  members: { id: string; username: string; avatar: string | null }[];
  discordRoles: { id: string; name: string }[];
  isAr: boolean;
  colors: AppColors;
  onClose: () => void;
  removeAssignment: (id: string) => Promise<void>;
}) {
  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.username || id;
  const discordRoleName = (id: string) =>
    discordRoles.find((r) => r.id === id)?.name || id;
  return (
    <ModalShell onClose={onClose} colors={colors}>
      {" "}
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: `1px solid ${colors.border}` }}
      >
        {" "}
        <div className="flex items-center gap-2">
          {" "}
          <span
            className="w-3 h-3 rounded-full"
            style={{ background: role.color || BRAND_ORANGE }}
          />{" "}
          <h3 className="font-semibold">
            {isAr ? `تعيينات ${role.name}` : `Assignments for ${role.name}`}
          </h3>{" "}
        </div>{" "}
        <button onClick={onClose}>
          <X className="w-5 h-5" style={{ color: colors.sub }} />
        </button>{" "}
      </div>{" "}
      <div
        className="px-5 py-4 space-y-3 overflow-y-auto max-h-[50vh]"
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        {roleAssigns.length === 0 ? (
          <p
            className="text-[13px] py-6 text-center"
            style={{ color: colors.sub }}
          >
            {" "}
            {isAr
              ? "لا توجد تعيينات لهذا الدور."
              : "No assignments for this role."}{" "}
          </p>
        ) : (
          <div className="space-y-2">
            {" "}
            {roleAssigns.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between p-3 rounded-xl border transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{ background: colors.bg, borderColor: colors.border }}
              >
                {" "}
                <div className="flex items-center gap-3 min-w-0">
                  {" "}
                  {a.discordUserId ? (
                    <>
                      {" "}
                      {(() => {
                        const m = members.find((x) => x.id === a.discordUserId);
                        return m?.avatar ? (
                          <img
                            src={m.avatar}
                            className="w-8 h-8 rounded-full border shadow-sm"
                            style={{ borderColor: colors.border }}
                            alt=""
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm"
                            style={{ background: "#5865F2" }}
                          >
                            {" "}
                            <Users className="w-4 h-4 text-white" />{" "}
                          </div>
                        );
                      })()}{" "}
                      <span
                        className="text-[13px] font-bold truncate"
                        style={{ color: colors.text }}
                      >
                        {memberName(a.discordUserId)}
                      </span>{" "}
                    </>
                  ) : (
                    <>
                      {" "}
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm"
                        style={{
                          background: colors.card,
                          border: `1px solid ${colors.border}`,
                        }}
                      >
                        {" "}
                        <span className="text-[12px] font-bold text-orange-500">
                          @
                        </span>{" "}
                      </div>{" "}
                      <span
                        className="text-[13px] font-bold truncate"
                        style={{ color: colors.text }}
                      >
                        {discordRoleName(a.discordRoleId!)}
                      </span>{" "}
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                        style={{
                          background: colors.card,
                          color: colors.sub,
                          border: `1px solid ${colors.border}`,
                        }}
                      >
                        {isAr ? "رول" : "Role"}
                      </span>{" "}
                    </>
                  )}{" "}
                </div>{" "}
                <button
                  onClick={async () => await removeAssignment(a.id)}
                  className="p-2 rounded-xl hover:bg-red-500/10 transition-colors shrink-0"
                  style={{ color: "#D0524A" }}
                >
                  {" "}
                  <Trash2 className="w-4 h-4" />{" "}
                </button>{" "}
              </div>
            ))}{" "}
          </div>
        )}{" "}
      </div>{" "}
      <div
        className="px-5 py-4 flex"
        style={{ borderTop: `1px solid ${colors.border}` }}
      >
        {" "}
        <button
          onClick={onClose}
          className="flex-1 py-2.5 rounded-xl text-[14px] font-medium"
          style={{ background: colors.bg, color: colors.text }}
        >
          {" "}
          {isAr ? "إغلاق" : "Close"}{" "}
        </button>{" "}
      </div>{" "}
    </ModalShell>
  );
}
