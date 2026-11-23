import React from "react";

export type NewsTone = "dark" | "light";

/**
 * Strips markdown tokens to produce a clean plain-text string (for snippets / alt text).
 */
export function stripMarkdown(text?: string): string {
  if (!text) return "";
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*•]\s+/gm, "")
    .replace(/^\d+[.)]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Renders rich inline markdown elements:
 * - **bold text**
 * - *italic text*
 * - `inline code`
 * - [links](url)
 */
export function renderInlineMarkdown(
  text: string,
  tone: NewsTone = "dark"
): React.ReactNode[] {
  if (!text) return [];

  // Match: [link](url) | **bold** | *italic* | `code`
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  const strongCls = tone === "dark" ? "text-white" : "text-zinc-900";
  const emCls = tone === "dark" ? "text-zinc-200" : "text-zinc-600";
  const codeCls =
    tone === "dark"
      ? "bg-white/10 text-orange-300 border border-white/10"
      : "bg-zinc-900/[0.055] text-orange-700 border border-zinc-900/[0.08]";
  const linkCls =
    tone === "dark"
      ? "text-orange-400 hover:text-orange-300"
      : "text-orange-600 hover:text-orange-700";

  return parts.map((part, index) => {
    if (!part) return null;

    // Link: [label](url)
    if (part.startsWith("[") && part.includes("](") && part.endsWith(")")) {
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (match) {
        return (
          <a
            key={index}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className={`${linkCls} underline underline-offset-2 transition-colors inline-flex items-center gap-0.5 font-medium`}
          >
            {match[1]}
          </a>
        );
      }
    }

    // Bold: **text**
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={index} className={`font-bold ${strongCls}`}>
          {part.slice(2, -2)}
        </strong>
      );
    }

    // Italic: *text*
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={index} className={`italic ${emCls}`}>
          {part.slice(1, -1)}
        </em>
      );
    }

    // Code: `code`
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={index}
          className={`px-1.5 py-0.5 rounded-md font-mono text-xs ${codeCls}`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <span key={index}>{part}</span>;
  });
}

/**
 * Full Markdown-lite block renderer for News Announcements:
 * Supports headings (#, ##, ###), bullet lists (- or *), numbered lists, and paragraphs.
 */
export function NewsMarkdown({
  content,
  className = "",
  tone = "dark",
}: {
  content?: string;
  className?: string;
  tone?: NewsTone;
}) {
  if (!content) return null;

  const boxCls =
    tone === "dark"
      ? "bg-white/[0.02] border border-white/5"
      : "bg-zinc-900/[0.025] border border-zinc-900/[0.06]";
  const bodyCls = tone === "dark" ? "text-zinc-200" : "text-zinc-700";
  const bodySoftCls = tone === "dark" ? "text-zinc-300" : "text-zinc-600";
  const headingCls = tone === "dark" ? "text-white" : "text-zinc-900";
  const numChipCls =
    tone === "dark"
      ? "bg-orange-500/20 border border-orange-400/30 text-orange-300"
      : "bg-orange-500/10 border border-orange-500/25 text-orange-700";

  // Split content into paragraph/block chunks by double newlines
  const blocks = content.split(/\n{2,}/);

  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((block, blockIdx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        const lines = trimmed.split("\n").map((l) => l.trim()).filter(Boolean);

        // Check if this block is a bullet list
        if (lines.every((l) => /^[-*•]\s+/.test(l))) {
          return (
            <div key={blockIdx} className={`space-y-2 my-2.5 p-3 rounded-2xl ${boxCls}`}>
              {lines.map((line, lineIdx) => {
                const textWithoutBullet = line.replace(/^[-*•]\s+/, "");
                return (
                  <div key={lineIdx} className="flex items-start gap-3">
                    <span className="w-2 h-2 rounded-full bg-gradient-to-tr from-orange-500 to-orange-400 mt-2 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                    <div className={`text-sm ${bodyCls} leading-relaxed flex-1`}>
                      {renderInlineMarkdown(textWithoutBullet, tone)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        // Check if this block is a numbered list
        if (lines.every((l) => /^\d+[.)]\s+/.test(l))) {
          return (
            <div key={blockIdx} className={`space-y-2 my-2.5 p-3 rounded-2xl ${boxCls}`}>
              {lines.map((line, lineIdx) => {
                const match = line.match(/^(\d+)[.)]\s+(.*)$/);
                const num = match ? match[1] : String(lineIdx + 1);
                const text = match ? match[2] : line;
                return (
                  <div key={lineIdx} className="flex items-start gap-3">
                    <span className={`w-5 h-5 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${numChipCls}`}>
                      {num}
                    </span>
                    <div className={`text-sm ${bodyCls} leading-relaxed flex-1`}>
                      {renderInlineMarkdown(text, tone)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        // Check if it's a single heading
        if (lines.length === 1 && lines[0].startsWith("#")) {
          const line = lines[0];
          if (line.startsWith("### ")) {
            return (
              <h5 key={blockIdx} className={`text-sm font-bold ${headingCls} tracking-tight mt-3`}>
                {renderInlineMarkdown(line.replace(/^###\s+/, ""), tone)}
              </h5>
            );
          }
          if (line.startsWith("## ")) {
            return (
              <h4 key={blockIdx} className={`text-base font-bold ${headingCls} tracking-tight mt-4`}>
                {renderInlineMarkdown(line.replace(/^##\s+/, ""), tone)}
              </h4>
            );
          }
          if (line.startsWith("# ")) {
            return (
              <h3 key={blockIdx} className={`text-lg font-black ${headingCls} tracking-tight mt-4`}>
                {renderInlineMarkdown(line.replace(/^#\s+/, ""), tone)}
              </h3>
            );
          }
        }

        // Mixed block: can have a bold title followed by bullet lines or normal lines
        return (
          <div key={blockIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              if (/^[-*•]\s+/.test(line)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2.5 ps-1 my-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400 mt-2 shrink-0 shadow-[0_0_6px_rgba(96,165,250,0.6)]" />
                    <div className={`text-sm ${bodySoftCls} leading-relaxed flex-1`}>
                      {renderInlineMarkdown(line.replace(/^[-*•]\s+/, ""), tone)}
                    </div>
                  </div>
                );
              }
              return (
                <p key={lineIdx} className={`text-sm ${bodySoftCls} leading-relaxed`}>
                  {renderInlineMarkdown(line, tone)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
