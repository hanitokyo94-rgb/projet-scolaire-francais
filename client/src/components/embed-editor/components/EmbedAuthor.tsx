import React from "react";
import { useParams } from "wouter";
import { ImageIcon, Link2 } from "@/components/ui/glass-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { ImageUrlOrUpload } from "./ImageUrlOrUpload";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
interface EmbedAuthorProps {
  value: { name: string; url?: string; iconUrl?: string };
  onChange: (updates: {
    authorName?: string;
    authorUrl?: string;
    authorIconUrl?: string;
  }) => void;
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
export function EmbedAuthor({
  value,
  onChange,
  registerFocus,
  activeTarget,
  max,
  isAr,
  placeholder,
}: EmbedAuthorProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  const [showAuthorUrl, setShowAuthorUrl] = React.useState(!!value.url);
  return (
    <div className="space-y-1.5">
      {" "}
      <div className="flex items-center gap-2 group/author">
        {" "}
        <Popover>
          {" "}
          <PopoverTrigger asChild>
            <div className="w-6 h-6 rounded-full bg-muted flex-shrink-0 cursor-pointer overflow-hidden flex items-center justify-center hover:bg-muted/80 transition-all">
              {value.iconUrl ? (
                <img
                  src={value.iconUrl}
                  alt="author"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-muted-foreground/70" />
              )}
            </div>
          </PopoverTrigger>{" "}
          <PopoverContent
            className="p-0 border-0 bg-transparent shadow-none"
            align="start"
          >
            {" "}
            <ImageUrlOrUpload
              value={value.iconUrl || ""}
              onChange={(url) => onChange({ authorIconUrl: url })}
              placeholder={isAr ? "رابط أيقونة الكاتب" : "Author icon URL..."}
              isAr={isAr}
            />{" "}
          </PopoverContent>{" "}
        </Popover>{" "}
        <input
          type="text"
          value={value.name || ""}
          onChange={(e) => onChange({ authorName: e.target.value })}
          onFocus={(e) =>
            registerFocus(e.target, (v) => onChange({ authorName: v }))
          }
          placeholder={placeholder}
          className="flex-1 bg-transparent outline-none text-xs font-semibold text-foreground placeholder:text-muted-foreground/50"
        />{" "}
        <div className="opacity-0 group-focus-within/author:opacity-100 group-hover/author:opacity-100 transition-opacity flex items-center gap-1.5 select-none">
          {" "}
          <CharCounter value={value.name || ""} max={max} />{" "}
          <button
            type="button"
            onClick={() => setShowAuthorUrl(!showAuthorUrl)}
            className={`p-1 rounded-[10px] hover:bg-muted transition-all ${showAuthorUrl ? "text-orange-500" : "text-muted-foreground"}`}
            title={isAr ? "رابط الكاتب" : "Author link"}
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
                  (v) => onChange({ authorName: v }),
                  emoji,
                );
              else onChange({ authorName: (value.name || "") + emoji });
            }}
            isAr={isAr}
            triggerClassName="p-1 border-0 bg-transparent hover:bg-muted rounded-lg"
            placeholderText=" "
          />{" "}
        </div>{" "}
      </div>{" "}
      {showAuthorUrl && (
        <input
          type="text"
          value={value.url || ""}
          onChange={(e) => onChange({ authorUrl: e.target.value })}
          placeholder={isAr ? "رابط المؤلف (URL)" : "Author URL..."}
          className="w-full bg-muted/50 border border-border rounded-lg px-2 py-1 text-[10px] text-foreground outline-none"
        />
      )}{" "}
    </div>
  );
}
