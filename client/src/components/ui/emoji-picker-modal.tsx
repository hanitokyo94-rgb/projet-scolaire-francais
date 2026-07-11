import { useMemo } from "react";
import { createPortal } from "react-dom";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

// Centered emoji-mart overlay. Replaces the 4 hand-rolled fixed-inset pickers
// in tickets/custom-actions. Emits a ready-to-store string: Discord custom
// syntax (<:name:id> / <a:name:id>) for server emojis, native char otherwise.
export interface ServerEmoji {
  id: string;
  name: string;
  animated?: boolean;
}

interface EmojiPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
  serverEmojis?: ServerEmoji[];
}

function toEmojiString(emoji: any, serverEmojis: ServerEmoji[]): string {
  if (emoji.src) {
    const se = serverEmojis.find((e) => e.id === emoji.id);
    return `<${se?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;
  }
  return emoji.native;
}

export function EmojiPickerModal({ open, onClose, onSelect, serverEmojis = [] }: EmojiPickerModalProps) {
  const { isDark } = useAppTheme();
  const { isAr } = useTranslation();

  const customEmojis = useMemo(() => {
    if (serverEmojis.length === 0) return undefined;
    return [{
      id: "server",
      name: isAr ? "إيموجي السيرفر" : "Server Emojis",
      emojis: serverEmojis.map((e) => ({
        id: e.id,
        name: e.name,
        keywords: [e.name, "server", "custom"],
        skins: [{ src: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}` }],
      })),
    }];
  }, [serverEmojis, isAr]);

  if (!open) return null;

  return createPortal(
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
    >
      <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <Picker
          data={data}
          custom={customEmojis}
          categories={serverEmojis.length > 0 ? ["server", "frequent", "people", "nature", "foods", "activity", "places", "objects", "symbols", "flags"] : undefined}
          onEmojiSelect={(emoji: any) => {
            onSelect(toEmojiString(emoji, serverEmojis));
            onClose();
          }}
          theme={isDark ? "dark" : "light"}
          perLine={8}
        />
      </div>
    </div>,
    document.body
  );
}
