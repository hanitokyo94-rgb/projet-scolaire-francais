import React from "react";
import { useParams } from "wouter";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { AutoTextarea } from "./AutoTextarea";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
interface EmbedContentProps {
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
}
export function EmbedContent({
  value,
  onChange,
  registerFocus,
  activeTarget,
  max,
  isAr,
}: EmbedContentProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  return (
    <div className="pl-12 pr-2 mb-3 space-y-1">
      {" "}
      <div className="relative group flex items-center bg-[#383a40] border border-white/5 rounded-xl px-3.5 py-2.5">
        {" "}
        <AutoTextarea
          value={value || ""}
          onChange={onChange}
          onFocusTarget={registerFocus}
          placeholder={
            isAr ? "محتوى الرسالة (اختياري)..." : "Content (optional)..."
          }
          className="text-sm text-[#dbdee1] pr-10"
        />{" "}
        <div className="absolute right-3.5 top-2.5 flex items-center gap-2 select-none">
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
            triggerClassName="p-1 border-0 bg-transparent hover:bg-white/5 rounded-lg"
            placeholderText=" "
          />{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
