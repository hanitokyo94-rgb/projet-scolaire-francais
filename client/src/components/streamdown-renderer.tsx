import React from "react";
import { Streamdown } from "streamdown";
import "streamdown/styles.css";

interface StreamdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

export function StreamdownRenderer({ content, isStreaming = false }: StreamdownRendererProps) {
  // Pre-process custom highlights like #channel, @role, :emoji:, and Hex colors
  // so they are rendered as styled HTML elements by Streamdown.
  const processed = content
    .replace(/#([\w\u0600-\u06FF-]+)/g, '<span class="mention-channel cursor-pointer hover:bg-orange-500/20 active:scale-95 transition-all inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-orange-500/12 text-orange-500 border border-orange-500/20">#$1</span>')
    .replace(/@([\w\u0600-\u06FF-]+)/g, '<span class="mention-role cursor-pointer hover:bg-blue-500/20 active:scale-95 transition-all inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-500/12 text-blue-400 border border-blue-500/20">@$1</span>')
    .replace(/:([\w-]+):/g, '<code class="emoji-code cursor-pointer hover:bg-purple-500/20 active:scale-95 transition-all text-[11px] px-1 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">:$1:</code>')
    .replace(/#([0-9A-Fa-f]{6})\b/g, (_, hex) => `<span class="color-mention cursor-pointer hover:opacity-80 active:scale-95 transition-all inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-[var(--app-bg)] border border-white/10" style="border-color:#${hex}44"><span class="w-2 h-2 rounded-full" style="background:#${hex}"></span>#${hex}</span>`);

  return (
    <div className="streamdown-container text-[13px] leading-relaxed text-[var(--app-text)] max-w-full overflow-hidden">
      <Streamdown
        mode={isStreaming ? "streaming" : "static"}
        dir="auto"
        controls={{
          code: { copy: true, download: false },
          table: { copy: true, download: true, fullscreen: false }
        }}
        className="w-full text-left"
      >
        {processed}
      </Streamdown>
    </div>
  );
}
