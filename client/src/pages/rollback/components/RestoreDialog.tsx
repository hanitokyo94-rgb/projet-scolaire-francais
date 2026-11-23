import { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Layout, RotateCcw, UserCheck } from "@/components/ui/glass-icons";
import {
  getRoleColor,
  type RestoreOptions,
  type Translations,
} from "../constants";
export function RestoreDialog({
  backup,
  open,
  onOpenChange,
  t,
  isAr,
  isLoading,
  onRestore,
  restoreOptions,
  setRestoreOptions,
}: {
  backup: any;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  t: Translations;
  isAr: boolean;
  isLoading: boolean;
  onRestore: () => void;
  restoreOptions: RestoreOptions;
  setRestoreOptions: React.Dispatch<React.SetStateAction<RestoreOptions>>;
}) {
  const { isDark, colors } = useAppTheme();
  const sel = backup;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {" "}
      <DialogContent
        className="max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl p-0"
        style={{
          background: colors.card,
          borderColor: colors.border,
          color: colors.text,
        }}
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div className="p-6 space-y-6">
          {" "}
          <DialogHeader>
            {" "}
            <DialogTitle className="text-xl font-semibold text-center">
              {t.confirmRestore}
            </DialogTitle>{" "}
            <DialogDescription
              className="text-center text-sm"
              style={{ color: colors.sub }}
            >
              {" "}
              {t.restoreDesc}{" "}
            </DialogDescription>{" "}
          </DialogHeader>{" "}
          <div className="space-y-3">
            {" "}
            <p
              className="text-[10px] font-bold uppercase tracking-widest text-right"
              style={{ color: colors.sub }}
            >
              {" "}
              {t.preview}{" "}
            </p>{" "}
            <div
              className="rounded-2xl overflow-hidden"
              style={{
                background: isDark ? "rgba(0,0,0,0.3)" : "#F5F5F5",
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              <div
                className="p-4 space-y-2"
                style={{ borderBottom: `1px solid ${colors.border}` }}
              >
                {" "}
                <p
                  className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 justify-end"
                  style={{ color: colors.sub }}
                >
                  {" "}
                  {t.categories} <Layout className="w-3 h-3" />{" "}
                </p>{" "}
                <div className="space-y-2">
                  {" "}
                  {sel?.data?.categories?.map((cat: any) => (
                    <div key={cat.id}>
                      {" "}
                      <p
                        className="text-xs font-semibold text-right"
                        style={{ color: colors.text }}
                      >
                        {cat.name}
                      </p>{" "}
                      <div
                        className="pr-3 mr-1 mt-1 space-y-0.5"
                        style={{ borderRight: `1px solid ${colors.border}` }}
                      >
                        {" "}
                        {sel?.data?.channels
                          ?.filter((ch: any) => ch.parent_id === cat.id)
                          .map((ch: any) => (
                            <p
                              key={ch.id}
                              className="text-[11px] text-right flex items-center justify-end gap-1"
                              style={{ color: colors.sub }}
                            >
                              {" "}
                              {ch.name}{" "}
                              <span className="opacity-40">#</span>{" "}
                            </p>
                          ))}{" "}
                      </div>{" "}
                    </div>
                  ))}{" "}
                </div>{" "}
              </div>{" "}
              <div className="p-4 space-y-2">
                {" "}
                <p
                  className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 justify-end"
                  style={{ color: colors.sub }}
                >
                  {" "}
                  {t.roles} <UserCheck className="w-3 h-3" />{" "}
                </p>{" "}
                <div className="flex flex-wrap gap-1.5 justify-end">
                  {" "}
                  {sel?.data?.roles?.map((role: any) => (
                    <span
                      key={role.id}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                      style={{
                        border: `1px solid ${colors.border}`,
                        background: isDark
                          ? "rgba(255,255,255,0.04)"
                          : "#EBEBEB",
                        color: getRoleColor(role.color),
                      }}
                    >
                      {" "}
                      {role.name}{" "}
                    </span>
                  ))}{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div className="space-y-3">
            {" "}
            <p
              className="text-[10px] font-bold uppercase tracking-widest text-right"
              style={{ color: colors.sub }}
            >
              {" "}
              {t.restore}{" "}
            </p>{" "}
            <div
              className="rounded-2xl overflow-hidden"
              style={{
                background: isDark ? "rgba(0,0,0,0.3)" : "#F5F5F5",
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              {(
                Object.entries(restoreOptions) as [
                  keyof RestoreOptions,
                  boolean,
                ][]
              ).map(([key, value], i, arr) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-4 transition-colors"
                  style={{
                    borderBottom:
                      i < arr.length - 1
                        ? `1px solid ${colors.border}`
                        : undefined,
                  }}
                >
                  {" "}
                  <Checkbox
                    id={key}
                    checked={value}
                    onCheckedChange={(c) =>
                      setRestoreOptions((prev) => ({ ...prev, [key]: !!c }))
                    }
                    className="rounded-md data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500"
                  />{" "}
                  <label
                    htmlFor={key}
                    className="text-sm cursor-pointer"
                    style={{ color: colors.text }}
                  >
                    {" "}
                    {t[key as keyof Translations] || key}{" "}
                  </label>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          <Button
            onClick={onRestore}
            disabled={isLoading}
            className="w-full h-12 rounded-[10px] font-bold text-sm transition-all active:scale-95 text-white"
            style={{ background: "#ffffff" }}
          >
            {" "}
            {isLoading ? (
              <RotateCcw className="w-4 h-4 animate-spin" />
            ) : (
              t.restore
            )}{" "}
          </Button>{" "}
        </div>{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
