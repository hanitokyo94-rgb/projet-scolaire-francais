import React, { useState, useCallback, useEffect } from "react";
import { Send, Bot, Hash, AtSign, Smile } from "lucide-react";
import { useChat } from "./chat-context";
import { getToken, getSessionUser, userAvatarUrl } from "./chat-utils";
export function MentionAutocomplete({
  guildId,
  inputRef: _ir,
  onInputChange,
}: {
  guildId: string | null;
  inputRef: any;
  onInputChange?: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"channel" | "role" | "emoji" | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [idx, setIdx] = useState(0);
  const fetchItems = useCallback(
    async (item: "channel" | "role" | "emoji", q: string) => {
      if (!guildId) {
        setItems([]);
        return;
      }
      const token = getToken();
      if (!token) return;
      try {
        const map: Record<string, string> = {
          channel: "channels",
          role: "roles",
          emoji: "emojis",
        };
        const res = await fetch(`/api/guilds/${guildId}/${map[item]}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        let data = await res.json();
        if (item === "channel")
          data = data.filter(
            (c: any) => c.type === 0 || c.type === 5 || c.type === 2,
          );
        if (item === "role")
          data = data.filter((r: any) => r.name !== "@everyone");
        const filtered = data
          .filter((i: any) => i.name?.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 8);
        setItems(filtered);
        setIdx(0);
      } catch {
        setItems([]);
      }
    },
    [guildId],
  );
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const input = _ir?.current;
      if (!input) return;
      const sel = input.selectionStart;
      const text = input.value.slice(0, sel);
      const lastHash = text.lastIndexOf("#");
      const lastAt = text.lastIndexOf("@");
      const lastColon = text.lastIndexOf(":");
      const lastSpace = Math.max(text.lastIndexOf(" "), text.lastIndexOf("\n"));
      let trigger: "channel" | "role" | "emoji" | null = null;
      let q = "";
      if (lastHash > lastSpace && lastHash > lastAt && lastHash > lastColon) {
        trigger = "channel";
        q = text.slice(lastHash + 1);
      } else if (
        lastAt > lastSpace &&
        lastAt > lastHash &&
        lastAt > lastColon
      ) {
        trigger = "role";
        q = text.slice(lastAt + 1);
      } else if (
        lastColon > lastSpace &&
        lastColon > lastHash &&
        lastColon > lastAt &&
        !text.slice(lastColon).includes(":")
      ) {
        trigger = "emoji";
        q = text.slice(lastColon + 1);
      }
      if (trigger && q.length >= 0) {
        setType(trigger);
        setQuery(q);
        setOpen(true);
        fetchItems(trigger, q);
      } else {
        setOpen(false);
      }
    };
    const input = _ir?.current;
    if (input) {
      input.addEventListener("keyup", handler);
      return () => input.removeEventListener("keyup", handler);
    }
  }, [_ir, fetchItems]);
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setIdx((i) => Math.min(i + 1, items.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setIdx((i) => Math.max(i - 1, 0));
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        if (items[idx]) select(items[idx]);
      }
      if (e.key === "Escape") {
        setOpen(false);
        if (_ir?.current) _ir.current.blur();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, idx, items, type, _ir]);
  const select = (item: any) => {
    if (!_ir?.current) return;
    const input = _ir.current;
    const sel = input.selectionStart;
    const text = input.value;
    const before = text.slice(0, sel);
    const after = text.slice(sel);
    const lastChar = type === "emoji" ? ":" : type === "channel" ? "#" : "@";
    const lastIdx = before.lastIndexOf(lastChar);
    const mention =
      type === "emoji"
        ? item.id
          ? `<:${item.name}:${item.id}>`
          : `:${item.name}:`
        : item.name;
    const newText = before.slice(0, lastIdx) + mention + " " + after;
    input.value = newText;
    onInputChange?.(newText);
    const newPos = before.slice(0, lastIdx).length + mention.length + 1;
    input.setSelectionRange(newPos, newPos);
    input.focus();
    setOpen(false);
  };
  if (!open || items.length === 0) return null;
  return (
    <div className="absolute bottom-full left-0 right-0 mb-1 z-[400] bg-card border border-card-border/30 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
      {" "}
      <div className="px-3 py-1.5 border-b border-card-border/20 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 sticky top-0 bg-card">
        {" "}
        {type === "channel" ? (
          <Hash className="w-3 h-3" />
        ) : type === "role" ? (
          <AtSign className="w-3 h-3" />
        ) : (
          <Smile className="w-3 h-3" />
        )}{" "}
        {type === "channel" ? "Channels" : type === "role" ? "Roles" : "Emojis"}{" "}
        <span className="text-muted-foreground/50 font-normal normal-case ms-auto text-[10px]">
          ↑↓ navigate ↵ select
        </span>{" "}
      </div>{" "}
      {items.map((item, i) => (
        <button
          key={item.id || item.name}
          onClick={() => select(item)}
          className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left transition-colors ${i === idx ? "bg-orange-500/10 text-orange-500" : "text-foreground hover:bg-card-border/10"}`}
          onMouseEnter={() => setIdx(i)}
        >
          {" "}
          {type === "emoji" ? (
            item.id ? (
              <img
                src={`https://cdn.discordapp.com/emojis/${item.id}.${item.animated ? "gif" : "png"}`}
                className="w-4 h-4"
                alt=""
              />
            ) : (
              <span>{item.name.slice(0, 2)}</span>
            )
          ) : type === "channel" ? (
            <Hash className="w-3 h-3 text-muted-foreground shrink-0" />
          ) : (
            <div
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: item.color
                  ? `#${item.color.toString(16).padStart(6, "0")}`
                  : "#888",
              }}
            />
          )}{" "}
          <span className="truncate">{item.name}</span>{" "}
        </button>
      ))}{" "}
    </div>
  );
}
export function ChatInputArea({
  inputRef,
}: {
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  const {
    input,
    setInput,
    handleSend,
    isGenerating,
    guildId,
    setShowGuildPicker,
    setGuildPickerGuilds,
  } = useChat();
  const userAvatar = userAvatarUrl();
  const sessionUser = getSessionUser();
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };
  return (
    <div className="px-4 py-3 border-t border-card-border/20 shrink-0">
      {" "}
      <div className="relative">
        {" "}
        <div className="flex items-center gap-2.5 bg-background/50 border border-card-border/30 rounded-2xl px-3.5 py-2.5 transition-all duration-200 focus-within:border-orange-500/30">
          {" "}
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              guildId
                ? "Ask AI to manage your server..."
                : "Select a server first..."
            }
            className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder-muted-foreground"
            disabled={!guildId}
          />{" "}
          <button
            onClick={handleSend}
            disabled={!input.trim() || isGenerating || !guildId}
            className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.3)] disabled:opacity-40 disabled:shadow-none transition-all hover:shadow-[0_0_16px_hsl(var(--primary)/0.45)]"
          >
            {" "}
            <Send className="w-3.5 h-3.5 text-white" />{" "}
          </button>{" "}
        </div>{" "}
        <MentionAutocomplete
          guildId={guildId}
          inputRef={inputRef}
          onInputChange={setInput}
        />{" "}
      </div>{" "}
      <div className="flex items-center justify-between mt-2 px-1">
        {" "}
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {" "}
          {userAvatar ? (
            <img src={userAvatar} alt="" className="w-4 h-4 rounded-full" />
          ) : (
            <Bot className="w-3 h-3" />
          )}{" "}
          {sessionUser?.username || "GPT-5.4 Nano"}{" "}
        </div>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <span className="text-[11px] text-muted-foreground/50">
            Type # @ : for mentions
          </span>{" "}
          <button
            onClick={() => {
              setShowGuildPicker(true);
              const token = getToken();
              if (token) {
                const cached = JSON.parse(
                  localStorage.getItem(`guilds_cache_${token}`) || "[]",
                );
                setGuildPickerGuilds(cached);
              }
            }}
            className="text-[11px] text-orange-500/70 hover:text-orange-500 transition-colors"
          >
            {" "}
            Switch server{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
