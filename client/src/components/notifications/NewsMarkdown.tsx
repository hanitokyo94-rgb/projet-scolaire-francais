import React from "react";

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
export function renderInlineMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];

  // Match: [link](url) | **bold** | *italic* | `code`
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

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
            className="text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors inline-flex items-center gap-0.5 font-medium"
          >
            {match[1]}
          </a>
        );
      }
    }

    // Bold: **text**
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={index} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // Italic: *text*
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={index} className="italic text-zinc-200">
          {part.slice(1, -1)}
        </em>
      );
    }

    // Code: `code`
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={index}
          className="px-1.5 py-0.5 rounded-md bg-white/10 text-blue-300 font-mono text-xs border border-white/10"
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
}: {
  content?: string;
  className?: string;
}) {
  if (!content) return null;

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
            <div key={blockIdx} className="space-y-2 my-2.5 p-3 rounded-2xl bg-white/[0.02] border border-white/5">
              {lines.map((line, lineIdx) => {
                const textWithoutBullet = line.replace(/^[-*•]\s+/, "");
                return (
                  <div key={lineIdx} className="flex items-start gap-3">
                    <span className="w-2 h-2 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-400 mt-2 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                    <div className="text-sm text-zinc-200 leading-relaxed flex-1">
                      {renderInlineMarkdown(textWithoutBullet)}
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
            <div key={blockIdx} className="space-y-2 my-2.5 p-3 rounded-2xl bg-white/[0.02] border border-white/5">
              {lines.map((line, lineIdx) => {
                const match = line.match(/^(\d+)[.)]\s+(.*)$/);
                const num = match ? match[1] : String(lineIdx + 1);
                const text = match ? match[2] : line;
                return (
                  <div key={lineIdx} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-lg bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {num}
                    </span>
                    <div className="text-sm text-zinc-200 leading-relaxed flex-1">
                      {renderInlineMarkdown(text)}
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
              <h5 key={blockIdx} className="text-sm font-bold text-white tracking-tight mt-3">
                {renderInlineMarkdown(line.replace(/^###\s+/, ""))}
              </h5>
            );
          }
          if (line.startsWith("## ")) {
            return (
              <h4 key={blockIdx} className="text-base font-bold text-white tracking-tight mt-4">
                {renderInlineMarkdown(line.replace(/^##\s+/, ""))}
              </h4>
            );
          }
          if (line.startsWith("# ")) {
            return (
              <h3 key={blockIdx} className="text-lg font-black text-white tracking-tight mt-4">
                {renderInlineMarkdown(line.replace(/^#\s+/, ""))}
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
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-2 shrink-0 shadow-[0_0_6px_rgba(96,165,250,0.6)]" />
                    <div className="text-sm text-zinc-300 leading-relaxed flex-1">
                      {renderInlineMarkdown(line.replace(/^[-*•]\s+/, ""))}
                    </div>
                  </div>
                );
              }
              return (
                <p key={lineIdx} className="text-sm text-zinc-300 leading-relaxed">
                  {renderInlineMarkdown(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
