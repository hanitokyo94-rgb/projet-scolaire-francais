import { TextureButton as Button } from "@/components/ui/texture-button";
import { Plus, ChevronRight } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { List } from "@/components/ui/glass-icons";
import { CustomActionConfig } from "../types";
import { mkSelect, mkOption } from "../constants";
import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectOption } from "./SelectOption";
export function SelectsStep({
  config,
  setConfig,
  isAr,
  colors,
  isDark,
  guildId,
  roles,
  expandedSelect,
  setExpandedSelect,
  expandedOpt,
  setExpandedOpt,
  emojiDisplay,
}: {
  config: CustomActionConfig;
  setConfig: (config: CustomActionConfig) => void;
  isAr: boolean;
  colors: any;
  isDark: boolean;
  guildId: string;
  roles: any[];
  expandedSelect: string | null;
  setExpandedSelect: (id: string | null) => void;
  expandedOpt: string | null;
  setExpandedOpt: (id: string | null) => void;
  emojiDisplay: (e: string) => React.ReactNode;
}) {
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`;
  return (
    <div className="space-y-4">
      {" "}
      <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <Button
            size="sm"
            onClick={() =>
              setConfig({
                ...config,
                selects: [...(config.selects || []), mkSelect() as any],
              })
            }
            disabled={(config.selects || []).length >= 5}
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
            {isAr ? "إضافة قائمة" : "Add Select"}{" "}
          </Button>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "القوائم المنسدلة" : "Select Menus"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {" "}
              {isAr
                ? "أقصى 5 قوائم، 25 خيار لكل قائمة"
                : "Max 5 menus, 25 options each"}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        {(config.selects || []).length === 0 && (
          <p className="text-center text-xs py-6" style={subColor}>
            {" "}
            {isAr ? "لا توجد قوائم بعد." : "No select menus yet."}{" "}
          </p>
        )}{" "}
        <div className="space-y-3">
          {" "}
          {(config.selects || []).map((sel: any, si: number) => (
            <div
              key={sel.id}
              className="rounded-2xl overflow-hidden"
              style={{ border: `1px solid ${colors.border}` }}
            >
              {" "}
              <div
                className="p-4 flex items-center justify-between cursor-pointer"
                style={{
                  background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)",
                }}
                onClick={() =>
                  setExpandedSelect(expandedSelect === sel.id ? null : sel.id)
                }
              >
                {" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500/50 hover:text-red-500 h-7 w-7"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfig({
                        ...config,
                        selects: (config.selects || []).filter(
                          (s: any) => s.id !== sel.id,
                        ),
                      });
                    }}
                  >
                    {" "}
                    <Trash2 className="w-3 h-3" />{" "}
                  </Button>{" "}
                  <List className="w-4 h-4" style={subColor} />{" "}
                  <span className="font-medium text-sm">
                    {sel.placeholder ||
                      (isAr ? `قائمة ${si + 1}` : `Select ${si + 1}`)}
                  </span>{" "}
                </div>{" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <span className="text-[10px]" style={subColor}>
                    {" "}
                    {sel.options?.length || 0}{" "}
                    {isAr ? "خيارات" : "options"}{" "}
                  </span>{" "}
                  <ChevronRight
                    className={`w-4 h-4 transition-transform ${expandedSelect === sel.id ? "rotate-90" : ""}`}
                    style={subColor}
                  />{" "}
                </div>{" "}
              </div>{" "}
              {expandedSelect === sel.id && (
                <div
                  className="p-4 space-y-4"
                  style={{ borderTop: `1px solid ${colors.border}` }}
                >
                  {" "}
                  <div className="space-y-1.5">
                    {" "}
                    <Label className="text-[10px]" style={subColor}>
                      {" "}
                      {isAr ? "نص القائمة (Placeholder)" : "Placeholder"}{" "}
                    </Label>{" "}
                    <Input
                      value={sel.placeholder || ""}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          selects: (config.selects || []).map((s: any) =>
                            s.id === sel.id
                              ? { ...s, placeholder: e.target.value }
                              : s,
                          ),
                        })
                      }
                      className={inputClass}
                      placeholder="Choose an option..."
                    />{" "}
                  </div>{" "}
                  <div className="space-y-2">
                    {" "}
                    <div className="flex items-center justify-between">
                      {" "}
                      <Label className="text-[10px]" style={subColor}>
                        {" "}
                        {isAr ? "الخيارات" : "Options"}{" "}
                      </Label>{" "}
                      <Button
                        size="sm"
                        onClick={() =>
                          setConfig({
                            ...config,
                            selects: (config.selects || []).map((s: any) =>
                              s.id === sel.id
                                ? {
                                    ...s,
                                    options: [
                                      ...(s.options || []),
                                      mkOption() as any,
                                    ],
                                  }
                                : s,
                            ),
                          })
                        }
                        disabled={(sel.options || []).length >= 25}
                        className="text-[10px] h-7 rounded-lg gap-1"
                        style={{
                          background: isDark
                            ? "rgba(255,255,255,0.05)"
                            : "rgba(0,0,0,0.06)",
                          color: colors.text,
                        }}
                      >
                        {" "}
                        <Plus className="w-2.5 h-2.5" />{" "}
                        {isAr ? "خيار" : "Option"}{" "}
                      </Button>{" "}
                    </div>{" "}
                    {(sel.options || []).map((opt: any, oi: number) => (
                      <SelectOption
                        key={opt.id}
                        opt={opt}
                        oi={oi}
                        isAr={isAr}
                        colors={colors}
                        isDark={isDark}
                        guildId={guildId}
                        roles={roles}
                        expandedOpt={expandedOpt}
                        setExpandedOpt={setExpandedOpt}
                        emojiDisplay={emojiDisplay}
                        onUpdate={(updates: any) =>
                          setConfig({
                            ...config,
                            selects: (config.selects || []).map((s: any) =>
                              s.id === sel.id
                                ? {
                                    ...s,
                                    options: (s.options || []).map((o: any) =>
                                      o.id === opt.id
                                        ? { ...o, ...updates }
                                        : o,
                                    ),
                                  }
                                : s,
                            ),
                          })
                        }
                        onDelete={() =>
                          setConfig({
                            ...config,
                            selects: (config.selects || []).map((s: any) =>
                              s.id === sel.id
                                ? {
                                    ...s,
                                    options: (s.options || []).filter(
                                      (o: any) => o.id !== opt.id,
                                    ),
                                  }
                                : s,
                            ),
                          })
                        }
                      />
                    ))}{" "}
                  </div>{" "}
                </div>
              )}{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
