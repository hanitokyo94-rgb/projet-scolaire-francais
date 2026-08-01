import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AppColors } from "@/lib/use-app-theme";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { X } from "lucide-react";
export function WhitelistSection({
  settings,
  guildData,
  onUpdate,
  colors,
  isDark,
  t,
}: {
  settings: any;
  guildData: any;
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
  t: any;
}) {
  const selectStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };
  return (
    <div
      className="p-5 rounded-2xl space-y-5 transition-all"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div className="text-right">
        {" "}
        <p className="text-xs" style={{ color: colors.sub }}>
          {t.whitelistDesc}
        </p>{" "}
        <p className="text-[10px] mt-1" style={{ color: colors.sub }}>
          تطبق أيضاً على Auto Restore — المستخدمون والرتب المضافة هنا لن يتم
          استرجاع المحذوف أو معاقبتهم
        </p>{" "}
      </div>{" "}
      {/* Whitelisted Roles */}{" "}
      <div className="space-y-2">
        {" "}
        <label
          className="text-[10px] block text-right"
          style={{ color: colors.sub }}
        >
          الرتب المسموحة
        </label>{" "}
        <div className="flex flex-wrap gap-2 justify-end mb-2">
          {" "}
          {settings.whitelistedRoles.map((roleId: string) => {
            const role = guildData?.roles?.find((r: any) => r.id === roleId);
            return (
              <div
                key={roleId}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              >
                {" "}
                <button
                  onClick={() =>
                    onUpdate(
                      "whitelistedRoles",
                      settings.whitelistedRoles.filter(
                        (id: string) => id !== roleId,
                      ),
                    )
                  }
                >
                  {" "}
                  <X className="w-3 h-3" style={{ color: colors.sub }} />{" "}
                </button>{" "}
                <span>{role?.name || roleId}</span>{" "}
              </div>
            );
          })}{" "}
        </div>{" "}
        <Select
          onValueChange={(v) =>
            !settings.whitelistedRoles.includes(v) &&
            onUpdate("whitelistedRoles", [...settings.whitelistedRoles, v])
          }
        >
          {" "}
          <SelectTrigger
            className="h-10 rounded-xl text-sm"
            data-testid="select-whitelist-roles"
            style={selectStyle}
          >
            {" "}
            <SelectValue placeholder="أضف رتبة..." />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              borderColor: colors.border,
              color: colors.text,
            }}
          >
            {" "}
            {guildData?.roles?.map((role: any) => (
              <SelectItem key={role.id} value={role.id}>
                {role.name}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
      </div>{" "}
      {/* Whitelisted Users */}{" "}
      <div className="space-y-2">
        {" "}
        <label
          className="text-[10px] block text-right"
          style={{ color: colors.sub }}
        >
          المستخدمين المسموحين
        </label>{" "}
        <div className="flex flex-wrap gap-2 justify-end mb-2">
          {" "}
          {settings.whitelistedUsers.map((userId: string) => {
            const user = guildData?.members?.find((m: any) => m.id === userId);
            return (
              <div
                key={userId}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              >
                {" "}
                <button
                  onClick={() =>
                    onUpdate(
                      "whitelistedUsers",
                      settings.whitelistedUsers.filter(
                        (id: string) => id !== userId,
                      ),
                    )
                  }
                >
                  {" "}
                  <X className="w-3 h-3" style={{ color: colors.sub }} />{" "}
                </button>{" "}
                <span>{user?.username || userId}</span>{" "}
              </div>
            );
          })}{" "}
        </div>{" "}
        <Select
          onValueChange={(v) =>
            !settings.whitelistedUsers.includes(v) &&
            onUpdate("whitelistedUsers", [...settings.whitelistedUsers, v])
          }
        >
          {" "}
          <SelectTrigger
            className="h-10 rounded-xl text-sm"
            data-testid="select-whitelist-users"
            style={selectStyle}
          >
            {" "}
            <SelectValue placeholder="أضف مستخدم..." />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              borderColor: colors.border,
              color: colors.text,
            }}
          >
            {" "}
            {guildData?.members?.map((member: any) => (
              <SelectItem key={member.id} value={member.id}>
                {" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <Avatar className="h-5 w-5">
                    {" "}
                    <AvatarImage src={member.avatar} />{" "}
                    <AvatarFallback className="text-[8px]">
                      ?
                    </AvatarFallback>{" "}
                  </Avatar>{" "}
                  <span>{member.username}</span>{" "}
                </div>{" "}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
      </div>{" "}
    </div>
  );
}
