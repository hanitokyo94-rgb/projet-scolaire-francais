import React from "react";

/**
 * Central Discord emoji parsing + rendering.
 *
 * Every dashboard page must render stored emoji values through <EmojiBadge />
 * (single emoji) or <EmojiText /> (text containing inline custom emojis).
 * A stored custom emoji is the raw Discord tag `<:name:id>` / `<a:name:id>`
 * — this module turns it into its real CDN image (static PNG or animated GIF)
 * so it survives page refreshes and never shows as raw text.
 */

export interface ParsedCustomEmoji {
  animated: boolean;
  name: string;
  id: string;
}

const CUSTOM_EMOJI_RE = /<(a)?:(\w+):(\d+)>/;

/** Parse a raw Discord custom emoji tag. Returns null for unicode emojis. */
export function parseEmoji(value: string | null | undefined): ParsedCustomEmoji | null {
  if (!value) return null;
  const m = value.match(CUSTOM_EMOJI_RE);
  if (!m) return null;
  return { animated: Boolean(m[1]), name: m[2], id: m[3] };
}

/** Build the Discord CDN url for a parsed custom emoji. */
export function emojiUrl(emoji: ParsedCustomEmoji, size = 64): string {
  const ext = emoji.animated ? "gif" : "png";
  return `https://cdn.discordapp.com/emojis/${emoji.id}.${ext}?size=${size}&quality=lossless`;
}

export function emojiUrlFromTag(tag: string | null | undefined, size = 64): string | null {
  const p = parseEmoji(tag);
  return p ? emojiUrl(p, size) : null;
}

export interface EmojiBadgeProps {
  /** Raw value — unicode emoji char or `<a:name:id>` tag. */
  value?: string | null;
  /** Rendered size in px (custom emojis are images; unicode scales via font-size). */
  size?: number;
  className?: string;
  /** Fallback shown when value is empty. */
  fallback?: React.ReactNode;
}

/**
 * Renders one emoji value as its real appearance — animated GIFs animate,
 * static PNGs render as images, unicode emojis render as text characters.
 */
export function EmojiBadge({ value, size = 20, className = "", fallback = null }: EmojiBadgeProps) {
  if (!value) return <>{fallback}</>;
  const parsed = parseEmoji(value);
  if (parsed) {
    return (
      <img
        src={emojiUrl(parsed, 64)}
        alt={parsed.name}
        title={`:${parsed.name}:`}
        className={`inline-block object-contain align-middle ${className}`}
        style={{ width: size, height: size }}
        draggable={false}
      />
    );
  }
  return (
    <span
      className={`inline-block leading-none align-middle ${className}`}
      style={{ fontSize: size, lineHeight: 1 }}
    >
      {value}
    </span>
  );
}

export interface EmojiTextProps {
  /** Text that may contain inline custom emoji tags mixed with normal text. */
  text?: string | null;
  size?: number;
  className?: string;
}

/**
 * Renders a string with inline `<:name:id>` / `<a:name:id>` tags as
 * normal text with real emoji images spliced in-place.
 */
export function EmojiText({ text, size = 20, className = "" }: EmojiTextProps) {
  if (!text) return null;
  const parts: React.ReactNode[] = [];
  let rest = text;
  let key = 0;
  while (rest.length > 0) {
    const m = rest.match(CUSTOM_EMOJI_RE);
    if (!m || m.index === undefined) {
      parts.push(<React.Fragment key={key++}>{rest}</React.Fragment>);
      break;
    }
    if (m.index > 0) {
      parts.push(<React.Fragment key={key++}>{rest.slice(0, m.index)}</React.Fragment>);
    }
    const parsed = parseEmoji(m[0]);
    if (parsed) {
      parts.push(
        <img
          key={key++}
          src={emojiUrl(parsed, 64)}
          alt={parsed.name}
          title={`:${parsed.name}:`}
          className={`inline-block object-contain align-middle ${className}`}
          style={{ width: size, height: size }}
          draggable={false}
        />,
      );
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return <>{parts}</>;
}
