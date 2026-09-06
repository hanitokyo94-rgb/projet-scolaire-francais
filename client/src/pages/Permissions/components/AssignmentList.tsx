import { Trash2, Users, X, Shield } from "lucide-react";
import { AppColors } from "@/lib/use-app-theme";
import { Assignment, Role } from "../types";
import { ModalShell } from "./ModalShell";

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
    <ModalShell onClose={onClose} colors={colors} size="md">
      {/* Header */}
      <div
        className={`px-5 pt-5 pb-4 border-b flex items-center gap-3 ${
          isAr ? "flex-row-reverse text-right" : "text-left"
        }`}
        style={{ borderColor: colors.border }}
      >
        <div
          className="p-2 rounded-xl shrink-0"
          style={{ background: "rgba(249,115,22,0.12)" }}
        >
          <Users className="w-4 h-4 text-orange-500" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: role.color || "#f97316" }}
            />
            <h3
              className="text-sm font-semibold truncate"
              style={{ color: colors.text }}
            >
              {isAr ? `تعيينات ${role.name}` : `Assignments for ${role.name}`}
            </h3>
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {roleAssigns.length}{" "}
            {isAr ? "عضو ورتبة حاصلين على هذا الدور" : "members & roles assigned"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-all hover:bg-white/10"
          style={{ color: colors.sub }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div
        className={`p-5 space-y-2.5 overflow-y-auto max-h-[60vh] ${
          isAr ? "text-right" : "text-left"
        }`}
        dir={isAr ? "rtl" : "ltr"}
      >
        {roleAssigns.length === 0 ? (
          <p
            className="text-xs py-8 text-center"
            style={{ color: colors.sub }}
          >
            {isAr
              ? "لا توجد تعيينات نشطة لهذا الدور."
              : "No active assignments for this role."}
          </p>
        ) : (
          <div className="space-y-2">
            {roleAssigns.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between p-3 rounded-xl border transition-all"
                style={{
                  background: "rgba(0,0,0,0.14)",
                  borderColor: colors.border,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {a.discordUserId ? (
                    <>
                      {(() => {
                        const m = members.find((x) => x.id === a.discordUserId);
                        return m?.avatar ? (
                          <img
                            src={m.avatar}
                            className="w-8 h-8 rounded-full border border-white/10 shrink-0"
                            alt=""
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold"
                            style={{ background: "#5865F2" }}
                          >
                            <Users className="w-4 h-4" />
                          </div>
                        );
                      })()}
                      <div className="min-w-0">
                        <span
                          className="text-xs font-semibold truncate block"
                          style={{ color: colors.text }}
                        >
                          {memberName(a.discordUserId)}
                        </span>
                        <span
                          className="text-[10px]"
                          style={{ color: colors.sub }}
                        >
                          {isAr ? "مستخدم" : "User"}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold"
                        style={{
                          background: "rgba(255,255,255,0.06)",
                          color: "#f97316",
                          border: `1px solid ${colors.border}`,
                        }}
                      >
                        @
                      </div>
                      <div className="min-w-0">
                        <span
                          className="text-xs font-semibold truncate block"
                          style={{ color: colors.text }}
                        >
                          {discordRoleName(a.discordRoleId!)}
                        </span>
                        <span
                          className="text-[10px]"
                          style={{ color: colors.sub }}
                        >
                          {isAr ? "رول Discord" : "Discord Role"}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => await removeAssignment(a.id)}
                  className="p-2 rounded-xl text-red-400 hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0"
                  title={isAr ? "إلغاء التعيين" : "Remove assignment"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className="px-5 py-4 border-t flex justify-end"
        style={{
          borderColor: colors.border,
          background: "rgba(0,0,0,0.14)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2 rounded-xl text-xs font-semibold border transition-all hover:bg-white/5"
          style={{
            borderColor: colors.border,
            color: colors.text,
          }}
        >
          {isAr ? "إغلاق" : "Close"}
        </button>
      </div>
    </ModalShell>
  );
}
