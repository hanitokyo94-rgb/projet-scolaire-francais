import React from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trophy, Plus, Award, Trash2 } from "lucide-react";
export function TicketPointsTab() {
  const { isDark, colors } = useAppTheme();
  const {
    config,
    setConfig,
    isAr,
    roles,
    addReward,
    removeReward,
    updateReward,
  } = useTicketConfig();
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;
  return (
    <div className="space-y-4">
      {" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <Switch
            checked={config.pointsSystem?.enabled || false}
            onCheckedChange={(c) =>
              setConfig({
                ...config,
                pointsSystem: { ...(config.pointsSystem || {}), enabled: c },
              })
            }
          />{" "}
          <div
            className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
          >
            {" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <h3 className="font-medium text-sm">
                {isAr ? "نظام النقاط" : "Points System"}
              </h3>{" "}
              <p className="text-xs" style={subColor}>
                {isAr
                  ? "احسب نقاط فريق الدعم تلقائياً"
                  : "Track support staff points automatically"}
              </p>{" "}
            </div>{" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.05)",
              }}
            >
              {" "}
              <Trophy className="w-4 h-4" style={subColor} />{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        {config.pointsSystem?.enabled && (
          <>
            {" "}
            <div
              className="space-y-2"
              style={{
                borderTop: `1px solid ${colors.border}`,
                paddingTop: "12px",
              }}
            >
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "نقاط لكل استلام" : "Points per claim"}
              </Label>{" "}
              <Input
                type="number"
                min={1}
                max={100}
                value={config.pointsSystem?.claimPoints || 1}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    pointsSystem: {
                      ...(config.pointsSystem || {}),
                      claimPoints: parseInt(e.target.value) || 1,
                    },
                  })
                }
                className={`${inputClass} h-11`}
              />{" "}
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "عند إلغاء الاستلام تُخصم نفس النقاط"
                  : "Points are deducted when unclaiming"}
              </p>{" "}
            </div>{" "}
            {/* Rewards */}{" "}
            <div
              className="space-y-3"
              style={{
                borderTop: `1px solid ${colors.border}`,
                paddingTop: "12px",
              }}
            >
              {" "}
              <div className="flex items-center justify-between">
                {" "}
                <Button
                  size="sm"
                  onClick={addReward}
                  className="text-xs rounded-xl gap-1.5"
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(0,0,0,0.06)",
                    color: colors.text,
                  }}
                >
                  {" "}
                  <Plus className="w-3 h-3" />{" "}
                  {isAr ? "إضافة مكافأة" : "Add Reward"}{" "}
                </Button>{" "}
                <div
                  className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}
                >
                  {" "}
                  <div className={isAr ? "text-right" : "text-left"}>
                    {" "}
                    <p className="font-medium text-sm">
                      {isAr ? "مكافآت الترقية" : "Rank Rewards"}
                    </p>{" "}
                    <p className="text-[10px]" style={subColor}>
                      {isAr
                        ? "رتبة تُعطى عند وصول لعدد نقاط"
                        : "Role given at point threshold"}
                    </p>{" "}
                  </div>{" "}
                  <Award className="w-4 h-4" style={subColor} />{" "}
                </div>{" "}
              </div>{" "}
              {(config.pointsSystem?.rewards || []).length === 0 && (
                <p className="text-center text-xs py-4" style={subColor}>
                  {isAr ? "لا توجد مكافآت. اضغط إضافة." : "No rewards yet."}
                </p>
              )}{" "}
              {(config.pointsSystem?.rewards || []).map(
                (reward: any, ri: number) => (
                  <div
                    key={ri}
                    className="p-4 rounded-xl space-y-3"
                    style={{
                      background: isDark
                        ? "rgba(0,0,0,0.15)"
                        : "rgba(0,0,0,0.03)",
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    {" "}
                    <div className="flex items-center justify-between">
                      {" "}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-500/50 hover:text-red-500 h-7 w-7"
                        onClick={() => removeReward(ri)}
                      >
                        {" "}
                        <Trash2 className="w-3 h-3" />{" "}
                      </Button>{" "}
                      <span className="text-[10px] font-bold" style={subColor}>
                        {isAr ? `مكافأة ${ri + 1}` : `Reward ${ri + 1}`}
                      </span>{" "}
                    </div>{" "}
                    <div className="grid grid-cols-2 gap-3">
                      {" "}
                      <div className="space-y-1.5">
                        {" "}
                        <Label className="text-[10px]" style={subColor}>
                          {isAr ? "عدد النقاط" : "Points Threshold"}
                        </Label>{" "}
                        <Input
                          type="number"
                          min={1}
                          value={reward.points || 10}
                          onChange={(e) =>
                            updateReward(
                              ri,
                              "points",
                              parseInt(e.target.value) || 10,
                            )
                          }
                          className={inputClass}
                        />{" "}
                      </div>{" "}
                      <div className="space-y-1.5">
                        {" "}
                        <Label className="text-[10px]" style={subColor}>
                          {isAr ? "الرتبة المعطاة" : "Role to Give"}
                        </Label>{" "}
                        <Select
                          value={reward.roleId || ""}
                          onValueChange={(v) => updateReward(ri, "roleId", v)}
                        >
                          {" "}
                          <SelectTrigger
                            className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
                          >
                            {" "}
                            <SelectValue
                              placeholder={isAr ? "اختر رتبة" : "Select role"}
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
                            {roles.map((r) => (
                              <SelectItem key={r.id} value={r.id}>
                                {r.name}
                              </SelectItem>
                            ))}{" "}
                          </SelectContent>{" "}
                        </Select>{" "}
                      </div>{" "}
                    </div>{" "}
                  </div>
                ),
              )}{" "}
            </div>{" "}
          </>
        )}{" "}
      </div>{" "}
    </div>
  );
}
