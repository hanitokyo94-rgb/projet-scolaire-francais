import * as React from "react"
import { useState } from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { cn } from "@/lib/utils"
import { ChevronDown } from "lucide-react"

const Select = SelectPrimitive.Root
const SelectGroup = SelectPrimitive.Group
const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex h-9 w-full items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm bg-background border border-input shadow-xs outline-none placeholder:text-muted-foreground focus:border-ring disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        "relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md",
        position === "popper" && "translate-y-1",
        className
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.Viewport
        className={cn(
          "p-1",
          position === "popper" && "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
))
SelectContent.displayName = SelectPrimitive.Content.displayName

const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

const SelectSeparator = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}

// ─── SettingsSelect (native <select> for settings page) ───────────────────────

interface SettingsSelectOption {
  value: string;
  label: string;
}

interface SettingsSelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: SettingsSelectOption[];
  isDark: boolean;
  isAr: boolean;
}

export function SettingsSelect({ label, value, onChange, options, isDark, isAr }: SettingsSelectProps) {
  const sub = isDark ? "#9CA3AF" : "#6B7280";
  const border = isDark ? "#2A2A30" : "#E5E7EB";
  const bg = isDark ? "#25252B" : "#F9FAFB";
  const text = isDark ? "#F5F5F5" : "#111827";
  const popover = isDark ? "#1C1C20" : "#FFFFFF";
  const accent = "#E8380D";
  const [search, setSearch] = useState("");
  const filtered = search.trim() ? options.filter(o => o.label.toLowerCase().includes(search.toLowerCase())) : options;

  return (
    <div className="px-4 pb-4" dir={isAr ? "rtl" : "ltr"}>
      {label ? (
        <label className="block text-xs mb-1.5" style={{ color: sub }}>{label}</label>
      ) : null}

      <div className="relative">
        <SelectPrimitive.Root value={value} onValueChange={(v) => { onChange(v); setSearch(""); }}>
          <SelectPrimitive.Trigger
            className="flex h-11 w-full items-center justify-between rounded-xl px-4 text-sm outline-none cursor-pointer"
            style={{
              background: bg,
              color: text,
              border: `1px solid ${border}`,
            }}
          >
            <SelectPrimitive.Value placeholder="Select..." />
            <ChevronDown className="w-4 h-4 opacity-60 shrink-0" style={{ color: sub }} />
          </SelectPrimitive.Trigger>

          <SelectPrimitive.Content
            position="popper"
            align={isAr ? "start" : "end"}
            sideOffset={4}
            className="z-[100] overflow-hidden rounded-xl border shadow-xl origin-top data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95"
            style={{
              background: popover,
              borderColor: border,
              minWidth: "var(--radix-select-trigger-width)",
              maxHeight: "240px",
            }}
            onCloseAutoFocus={(e) => { setSearch(""); e.preventDefault(); }}
          >
            {filtered.length > 0 ? (
              <SelectPrimitive.Viewport className="p-1 max-h-[200px] overflow-y-auto">
                {options.length > 4 && (
                  <div className="px-2 pb-1.5 sticky top-0" style={{ background: popover }}>
                    <input
                      autoFocus
                      dir={isAr ? "rtl" : "ltr"}
                      placeholder={isAr ? "بحث..." : "Search..."}
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      className="w-full h-8 rounded-lg px-3 text-xs outline-none"
                      style={{
                        background: isDark ? "#2A2A30" : "#F3F4F6",
                        color: text,
                        border: `1px solid ${border}`,
                      }}
                      onKeyDown={e => e.stopPropagation()}
                    />
                  </div>
                )}
                {filtered.map((o) => (
                  <SelectPrimitive.Item
                    key={o.value}
                    value={o.value}
                    className="relative flex cursor-pointer items-center rounded-lg px-3 py-2.5 text-sm outline-none"
                    style={{ color: text, textAlign: isAr ? "right" : "left" }}
                  >
                    <SelectPrimitive.ItemText>
                      {o.label}
                    </SelectPrimitive.ItemText>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
            ) : (
              <div className="p-4 text-center text-xs" style={{ color: sub }}>
                {isAr ? "لا توجد نتائج" : "No results"}
              </div>
            )}
          </SelectPrimitive.Content>
        </SelectPrimitive.Root>
      </div>
    </div>
  );
}
