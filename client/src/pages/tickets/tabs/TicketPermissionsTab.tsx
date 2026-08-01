import React from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Lock, Radio, Shield } from "lucide-react";
export function TicketPermissionsTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, roles } = useTicketConfig();
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  return (
    <div className="space-y-4">
      {" "}
      {/* Claim Roles */}{" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Lock className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "رتب الاستلام" : "Claim Roles"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "فقط هذه الرتب تقدر تستلم التذكرة"
                : "Only these roles can claim tickets"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <Select
          onValueChange={(v) => {
            if (!config.claimRoles?.includes(v))
              setConfig({
                ...config,
                claimRoles: [...(config.claimRoles || []), v],
              });
          }}
        >
          {" "}
          <SelectTrigger
            className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
          >
            {" "}
            <SelectValue
              placeholder={isAr ? "أضف رتبة..." : "Add a role..."}
            />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            {roles
              .filter((r) => !config.claimRoles?.includes(r.id))
              .map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
        {(config.claimRoles || []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {" "}
            {config.claimRoles.map((roleId: string) => {
              const role = roles.find((r) => r.id === roleId);
              return (
                <div
                  key={roleId}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,0,0,0.06)",
                    color: colors.text,
                  }}
                >
                  {" "}
                  <Shield className="w-3 h-3" /> {role?.name || roleId}{" "}
                  <button
                    onClick={() =>
                      setConfig({
                        ...config,
                        claimRoles: config.claimRoles.filter(
                          (r: string) => r !== roleId,
                        ),
                      })
                    }
                    className="text-red-400 hover:text-red-500 ml-1"
                  >
                    ×
                  </button>{" "}
                </div>
              );
            })}{" "}
          </div>
        )}{" "}
        {(config.claimRoles || []).length === 0 && (
          <p className="text-xs" style={subColor}>
            {isAr
              ? "إذا لم تحدد رتبة، يحق للجميع ذوي صلاحية الـ Admin الاستلام."
              : "If empty, only Admins can claim."}
          </p>
        )}{" "}
      </div>{" "}
      {/* Admin Mention Roles */}{" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Radio className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "تنبيه الإدارة عند الفتح" : "Notify Roles on Open"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "ينشن هذه الرتب عند فتح تذكرة"
                : "Mentions these roles when a ticket is opened"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <Select
          onValueChange={(v) => {
            const cur = config.mentionRoles || [];
            if (!cur.includes(v))
              setConfig({ ...config, mentionRoles: [...cur, v] });
          }}
        >
          {" "}
          <SelectTrigger
            className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
          >
            {" "}
            <SelectValue
              placeholder={isAr ? "أضف رتبة..." : "Add a role..."}
            />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            {roles
              .filter((r) => !(config.mentionRoles || []).includes(r.id))
              .map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
        {(config.mentionRoles || []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {" "}
            {config.mentionRoles.map((roleId: string) => {
              const role = roles.find((r) => r.id === roleId);
              return (
                <div
                  key={roleId}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,0,0,0.06)",
                    color: colors.text,
                  }}
                >
                  {" "}
                  <Radio className="w-3 h-3" /> {role?.name || roleId}{" "}
                  <button
                    onClick={() =>
                      setConfig({
                        ...config,
                        mentionRoles: config.mentionRoles.filter(
                          (r: string) => r !== roleId,
                        ),
                      })
                    }
                    className="text-red-400 hover:text-red-500 ml-1"
                  >
                    ×
                  </button>{" "}
                </div>
              );
            })}{" "}
          </div>
        )}{" "}
      </div>{" "}
    </div>
  );
}
