import { ColorPickerPanel } from "@/components/ui/color-picker";

/**
 * Embed-editor colour popover — now a thin wrapper over the shared
 * theme-aware ColorPickerPanel (presets + hex + eyedropper) so the embed
 * colour picker matches the rest of the dashboard.
 */
export function ColorPopover({
  color,
  onChange,
  isAr = false,
}: {
  color: string;
  onChange: (c: string) => void;
  isAr?: boolean;
}) {
  return <ColorPickerPanel value={color} onChange={onChange} isAr={isAr} />;
}
