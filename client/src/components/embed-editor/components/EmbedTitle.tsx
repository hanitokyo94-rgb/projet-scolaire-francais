import React from "react";
import { useParams } from "wouter";
import { Link2 } from "@/components/ui/glass-icons";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
interface EmbedTitleProps {
  value: { title: string; url?: string };
  onChange: (updates: { title?: string; titleUrl?: string }) => void;
  registerFocus: (
    el: HTMLTextAreaElement | HTMLInputElement,
    setter: (v: string) => void,
  ) => void;
  activeTarget: React.MutableRefObject<{
    el: HTMLTextAreaElement | HTMLInputElement;
    setter: (v: string) => void;
  } | null>;
  max: number;
  isAr: boolean;
  placeholder: string;
}
export function EmbedTitle({
  value,
  onChange,
  registerFocus,
  activeTarget,
  max,
  isAr,
  placeholder,
}: EmbedTitleProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  const [showTitleUrl, setShowTitleUrl] = React.useState(!!value.url);
  return (
    <div className="space-y-1.5">
      {" "}
      <div className="flex items-center gap-2 group/title">
        {" "}
        <input
          type="text"
          value={value.title || ""}
          onChange={(e) => onChange({ title: e.target.value })}
          onFocus={(e) =>
            registerFocus(e.target, (v) => onChange({ title: v }))
          }
          placeholder={placeholder}
          className="flex-1 bg-transparent outline-none text-base font-bold text-foreground placeholder:text-muted-foreground/50"
        />{" "}
        <div className="opacity-0 group-focus-within/title:opacity-100 group-hover/title:opacity-100 transition-opacity flex items-center gap-1.5 select-none">
          {" "}
          <CharCounter value={value.title || ""} max={max} />{" "}
          <button
            type="button"
            onClick={() => setShowTitleUrl(!showTitleUrl)}
            className={`p-1 rounded-[10px] hover:bg-muted transition-all ${showTitleUrl ? "text-orange-500" : "text-muted-foreground"}`}
            title={isAr ? "رابط العنوان" : "Title link"}
          >
            {" "}
            <Link2 className="w-3.5 h-3.5" />{" "}
          </button>{" "}
          <EmojiPicker
              guildId={guildId}
            onSelect={(emoji) => {
              const el = activeTarget.current?.el;
              if (el)
                insertAtCursor(
                  el,
                  el.value,
                  (v) => onChange({ title: v }),
                  emoji,
                );
              else onChange({ title: (value.title || "") + emoji });
            }}
            isAr={isAr}
            triggerClassName="p-1 border-0 bg-transparent hover:bg-muted rounded-lg"
            placeholderText=" "
          />{" "}
        </div>{" "}
      </div>{" "}
      {showTitleUrl && (
        <input
          type="text"
          value={value.url || ""}
          onChange={(e) => onChange({ titleUrl: e.target.value })}
          placeholder={isAr ? "رابط العنوان (URL)" : "Title URL..."}
          className="w-full bg-muted/50 border border-border rounded-lg px-2 py-1 text-[10px] text-foreground outline-none"
        />
      )}{" "}
    </div>
  );
}
