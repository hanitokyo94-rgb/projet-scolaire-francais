import React from "react";
import { useParams } from "wouter";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { AutoTextarea } from "./AutoTextarea";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
interface EmbedDescriptionProps {
  value: string;
  onChange: (value: string) => void;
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
export function EmbedDescription({
  value,
  onChange,
  registerFocus,
  activeTarget,
  max,
  isAr,
  placeholder,
}: EmbedDescriptionProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  return (
    <div className="relative group/desc">
      {" "}
      <AutoTextarea
        value={value || ""}
        onChange={onChange}
        onFocusTarget={registerFocus}
        placeholder={placeholder}
        className="text-[13px] leading-relaxed text-foreground"
      />{" "}
      <div className="absolute right-0 bottom-1 opacity-0 group-focus-within/desc:opacity-100 group-hover/desc:opacity-100 transition-opacity flex items-center gap-1.5 select-none bg-background/80 pl-1 py-0.5 rounded">
        {" "}
        <CharCounter value={value || ""} max={max} />{" "}
        <EmojiPicker
              guildId={guildId}
          onSelect={(emoji) => {
            const el = activeTarget.current?.el;
            if (el) insertAtCursor(el, el.value, onChange, emoji);
            else onChange((value || "") + emoji);
          }}
          isAr={isAr}
          triggerClassName="p-1 border-0 bg-transparent hover:bg-muted rounded-lg"
          placeholderText=" "
        />{" "}
      </div>{" "}
    </div>
  );
}
