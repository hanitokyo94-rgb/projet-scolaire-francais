import { ArrowUpRight } from "lucide-react";
import { Activity, Bell, BookOpen, Bot, Crown, Gift, Hash, HelpCircle, MessageSquare, Music, Palette, RefreshCw, Server, Settings, Shield, Smile, User, Users, Zap } from "@/components/ui/glass-icons";

export const STEP_ICONS: Record<string, any> = {
  get_guilds: Server, get_channels: Hash, get_roles: Users, get_emojis: Smile,
  get_members: Users, get_settings: Settings, get_welcome: MessageSquare,
  get_tickets: MessageSquare, get_levels: BookOpen, get_autorole: Shield,
  get_protection: Shield, get_botprofile: User, get_characterai: Bot,
  get_notifications: Bell, get_giveaway: Gift, get_warns: Shield,
  get_invites: ArrowUpRight, get_playlists: Music, get_subs: Crown,
  get_codes: Crown, get_custom_actions: Zap, get_role_backup: RefreshCw,
  get_usage: Activity, get_me: User, get_theme: Palette,
  save_settings: Settings, save_welcome: MessageSquare, save_tickets: MessageSquare,
  save_levels: BookOpen, save_autorole: Shield, save_protection: Shield,
  save_botprofile: User, save_characterai: Bot, save_theme: Palette,
  save_notifications_youtube: Bell, save_notifications_twitch: Bell,
  save_notifications_tiktok: Bell, save_notifications_kick: Bell,
  save_giveaway: Gift, save_warns: Shield, save_invites: ArrowUpRight,
  save_playlists: Music, save_custom_actions: Zap, save_role_backup: RefreshCw,
  ask_user: HelpCircle, ask_question: HelpCircle,
};

export function renderMarkdown(text: string): string {
  const codeBlocks: string[] = [];
  let placeholderText = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const displayLang = lang || "code";
    const escapedCode = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const blockHtml = `<div class="my-3 rounded-xl overflow-hidden border border-card-border/30 bg-[#0e1117] font-mono text-xs shadow-md">
  <div class="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-card-border/20 text-muted-foreground text-[11px] font-sans">
    <span class="uppercase font-semibold tracking-wider text-orange-500/90">${displayLang}</span>
    <button 
      class="copy-code-btn flex items-center gap-1 hover:text-foreground transition-colors active:scale-95 cursor-pointer text-[11px] text-muted-foreground"
      data-code="${encodeURIComponent(code.trim())}"
      onclick="
        navigator.clipboard.writeText(decodeURIComponent(this.getAttribute('data-code')));
        const textSpan = this.querySelector('.copy-btn-text');
        if (textSpan) {
          textSpan.textContent = 'Copied!';
          setTimeout(() => textSpan.textContent = 'Copy', 2000);
        }
      "
    >
      <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
      <span class="copy-btn-text">Copy</span>
    </button>
  </div>
  <pre class="p-3.5 overflow-x-auto text-[12px] leading-relaxed text-[#c9d1d9] bg-[#0d1117] text-left" style="direction: ltr;"><code class="language-${displayLang}">${escapedCode}</code></pre>
</div>`;
    codeBlocks.push(blockHtml);
    return `__CODE_BLOCK_PLACEHOLDER_${idx}__`;
  });

  placeholderText = placeholderText.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:hsl(24, 96%, 54%)" class="font-semibold">$1</strong>');
  placeholderText = placeholderText.replace(/\*([^*]+)\*/g, '<em class="italic text-foreground/85">$1</em>');
  placeholderText = placeholderText.replace(/`([^`\n]+)`/g, '<code class="px-1.5 py-0.5 mx-0.5 rounded font-mono text-xs bg-orange-500/10 text-orange-400 border border-orange-500/15">$1</code>');
  placeholderText = placeholderText
    .replace(/^### (.*$)/gim, '<h4 class="text-xs font-bold text-foreground mt-3 mb-1 flex items-center gap-1.5">$1</h4>')
    .replace(/^## (.*$)/gim, '<h3 class="text-sm font-bold text-foreground mt-4 mb-1.5 flex items-center gap-2">$1</h3>')
    .replace(/^# (.*$)/gim, '<h2 class="text-base font-extrabold text-foreground mt-5 mb-2 flex items-center gap-2">$1</h2>');
  placeholderText = placeholderText.replace(/^(?:---|───)\s*$/gim, '<hr class="my-3 border-t border-card-border/20" />');
  placeholderText = placeholderText.replace(/^\s*-\s+(.*$)/gim, '<li class="list-inside list-disc ps-2 text-xs text-foreground/90 leading-relaxed mb-1">$1</li>');

  placeholderText = placeholderText
    .replace(/#([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-orange-500/12 text-orange-500 border border-orange-500/20">#$1</span>')
    .replace(/@([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-gray-500/12 text-gray-400 border border-gray-500/20">@$1</span>')
    .replace(/:([\w-]+):/g, '<code class="text-[11px] px-1 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">:$1:</code>')
    .replace(/#([0-9A-Fa-f]{6})\b/g, (_, hex) => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-background border" style="border-color:#${hex}44"><span class="w-2 h-2 rounded-full" style="background:#${hex}"></span>#${hex}</span>`);

  const finalParts = placeholderText.split(/(__CODE_BLOCK_PLACEHOLDER_\d+__)/g);
  const formatted = finalParts.map((part) => {
    if (part.startsWith("__CODE_BLOCK_PLACEHOLDER_")) {
      const idx = parseInt(part.match(/\d+/)![0], 10);
      return codeBlocks[idx];
    }
    return part.replace(/\n/g, "<br>");
  }).join("");

  return formatted;
}

export function getToken(): string | null {
  try { return JSON.parse(localStorage.getItem("auth_session") || "{}").token || null; }
  catch { return null; }
}

export function getSessionUser(): { id: string; username: string; discordId: string; avatar?: string } | null {
  try { return JSON.parse(localStorage.getItem("auth_session") || "{}").user || null; }
  catch { return null; }
}

export function getCurrentGuildId(): string | null {
  const m = window.location.pathname.match(/\/dashboard\/([^/]+)/);
  return m ? m[1] : null;
}

export function guildIconUrl(guild: any): string | null {
  if (guild.icon)
    return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${guild.icon.startsWith("a_") ? "gif" : "png"}`;
  return null;
}

export function userAvatarUrl(): string | null {
  const user = getSessionUser();
  if (!user?.avatar) return null;
  // Rose dédiée du compte de démo : servie par nous, pas par le CDN Discord.
  if (user.avatar.startsWith("local:"))
    return `/avatar-${user.avatar.slice("local:".length)}.png`;
  if (user.discordId)
    return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`;
  return null;
}

/** Résout l'URL d'avatar depuis un objet session/user complet. */
export function resolveAvatarUrl(
  user: { id?: string; discordId?: string; avatar?: string | null } | null | undefined,
): string {
  if (user?.avatar) {
    if (user.avatar.startsWith("local:"))
      return `/avatar-${user.avatar.slice("local:".length)}.png`;
    return `https://cdn.discordapp.com/avatars/${user.discordId || user.id}/${user.avatar}.png`;
  }
  return `https://cdn.discordapp.com/embed/avatars/${parseInt(user?.discordId || user?.id || "0", 10) % 5}.png`;
}

export function newSessionId(): string { return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }
export function newMsgId(r: string): string { return `${r}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

export const CURRENT_KEY = "ai_current_session";
