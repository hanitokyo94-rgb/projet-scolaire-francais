import { Check, Loader2 } from "lucide-react";
import { BarChart3, Compass, Edit2, Image, Server, ShieldAlert, Sparkles } from "@/components/ui/glass-icons";
export function GuildRow({
  g,
  editingId,
  setEditingId,
  tempNote,
  setTempNote,
  handleSaveNote,
  openGrantDialog,
  api,
  toggleUsage,
  expandedUsageId,
  loadingUsageId,
  usageStats,
  handleToggle,
}: any) {
  const isUsageExpanded = expandedUsageId === g.id;
  const isUsageLoading = loadingUsageId === g.id;
  const stats = usageStats[g.id];
  return (
    <div className="ap-card flex flex-col gap-4 p-5 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl">
      {" "}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {" "}
        <div className="flex items-start gap-3.5 min-w-0">
          {" "}
          <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[hsl(var(--foreground)/0.08)] flex items-center justify-center border border-[hsl(var(--foreground)/0.18)]">
            {" "}
            {g.icon ? (
              <img src={g.icon} alt="" className="w-full h-full object-cover" />
            ) : (
              <Server size={20} className="text-foreground" />
            )}{" "}
          </div>{" "}
          <div className="flex-1 min-w-0">
            {" "}
            <h4 className="text-sm font-bold text-[var(--ap-text)] truncate flex items-center gap-2">
              {" "}
              {g.name}{" "}
              <span className="text-[10px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-[var(--ap-muted)]">
                {" "}
                {g.memberCount} members{" "}
              </span>{" "}
            </h4>{" "}
            <p
              className="text-[10px] font-mono text-[var(--ap-muted)] select-all text-left mt-0.5"
              dir="ltr"
            >
              {" "}
              {g.id}{" "}
            </p>{" "}
            {editingId === g.id ? (
              <div className="flex items-center gap-2 mt-2">
                {" "}
                <input
                  className="ap-input py-0.5 px-2 text-xs"
                  placeholder="Admin note..."
                  value={tempNote}
                  onChange={(e) => setTempNote(e.target.value)}
                />{" "}
                <button
                  className="p-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-[10px] cursor-pointer"
                  onClick={() => handleSaveNote(g.id)}
                >
                  {" "}
                  <Check size={12} />{" "}
                </button>{" "}
              </div>
            ) : (
              <p className="text-xs text-[var(--ap-muted)] flex items-center gap-1 mt-1.5 group select-none">
                {" "}
                <span className="italic">
                  {g.adminNote || "No admin note"}
                </span>{" "}
                <button
                  className="p-0.5 bg-transparent border-0 text-[var(--ap-muted)] hover:text-white transition cursor-pointer"
                  onClick={() => {
                    setEditingId(g.id);
                    setTempNote(g.adminNote || "");
                  }}
                >
                  {" "}
                  <Edit2 size={10} />{" "}
                </button>{" "}
              </p>
            )}{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center gap-2.5 self-end md:self-auto flex-wrap">
          {" "}
          <div className="flex flex-col gap-0.5">
            {" "}
            <span className="text-[9px] text-[var(--ap-muted)] font-semibold select-none">
              PLAN LEVEL
            </span>{" "}
            <button
              className="ap-input py-1 px-3 bg-[#161822] text-xs font-semibold rounded-[10px] text-foreground border border-white/10 cursor-pointer hover:border-[hsl(var(--foreground)/0.4)] hover:bg-[hsl(var(--foreground)/0.08)] transition-colors"
              onClick={() => openGrantDialog(g.id)}
              disabled={api.updateGuildPlan.isPending}
            >
              {" "}
              {g.plan || "free"} → Grant Plan{" "}
            </button>{" "}
          </div>{" "}
          <button
            className={`ap-btn-ghost text-xs hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground flex items-center gap-1 cursor-pointer self-end ${isUsageExpanded ? "border-[hsl(var(--foreground)/0.4)] text-foreground" : ""}`}
            onClick={() => toggleUsage(g.id)}
          >
            {" "}
            <BarChart3 size={13} /> Usage{" "}
          </button>{" "}
          <button
            className={`text-xs px-3 py-1.5 rounded-[10px] border transition-colors cursor-pointer self-end ${g.botEnabled ? "border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10" : "border-rose-500/50 text-rose-400 hover:bg-rose-500/10"}`}
            onClick={() => handleToggle(g.id, !g.botEnabled)}
            disabled={api.updateGuildConfig.isPending}
          >
            {" "}
            {g.botEnabled ? "✓ Bot Enabled" : "✗ Bot Blocked"}{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
      {isUsageExpanded && (
        <div className="border-t border-white/5 pt-4 animate-in slide-in-from-top-3 duration-200">
          {" "}
          {isUsageLoading ? (
            <div className="flex items-center justify-center py-6 gap-2 text-xs text-[var(--ap-muted)]">
              {" "}
              <Loader2 size={14} className="animate-spin text-foreground" />{" "}
              Fetching metrics...{" "}
            </div>
          ) : stats ? (
            <div className="space-y-4">
              {" "}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {" "}
                <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                  {" "}
                  <span className="text-[10px] text-[var(--ap-muted)] block select-none">
                    TODAY ACTIONS
                  </span>{" "}
                  <strong className="text-sm text-white/95 mt-1 block">
                    {stats.todayActions}
                  </strong>{" "}
                </div>{" "}
                <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                  {" "}
                  <span className="text-[10px] text-[var(--ap-muted)] block select-none">
                    MONTHLY ACTIONS
                  </span>{" "}
                  <strong className="text-sm text-white/95 mt-1 block">
                    {stats.monthlyActions}
                  </strong>{" "}
                </div>{" "}
                <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                  {" "}
                  <span className="text-[10px] text-[var(--ap-muted)] block select-none">
                    TOTAL ACTIONS
                  </span>{" "}
                  <strong className="text-sm text-white/95 mt-1 block">
                    {stats.totalActions}
                  </strong>{" "}
                </div>{" "}
                <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                  {" "}
                  <span className="text-[10px] text-[var(--ap-muted)] block select-none">
                    PLAN LEVEL
                  </span>{" "}
                  <strong className="text-sm text-foreground uppercase mt-1 block">
                    {stats.plan}
                  </strong>{" "}
                </div>{" "}
              </div>{" "}
              {stats.dailyLimit && (
                <div className="bg-white/[0.01] border border-white/5 p-4 rounded-xl space-y-2">
                  {" "}
                  <div className="flex justify-between items-center text-xs select-none">
                    {" "}
                    <span className="font-semibold text-[var(--ap-text)]">
                      Daily API Limit Progress
                    </span>{" "}
                    <span className="font-mono text-[var(--ap-muted)]">
                      {" "}
                      {stats.dailyLimit.used} / {stats.dailyLimit.limit}{" "}
                      requests{" "}
                    </span>{" "}
                  </div>{" "}
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    {" "}
                    <div
                      className="h-full bg-[hsl(var(--foreground))] transition-all"
                      style={{
                        width: `${Math.min(100, ((stats.dailyLimit.used || 0) / (stats.dailyLimit.limit || 100)) * 100)}%`,
                      }}
                    />{" "}
                  </div>{" "}
                  <div className="flex justify-between items-center text-[10px] text-[var(--ap-muted)] select-none">
                    {" "}
                    <span>
                      {stats.dailyLimit.remaining} remaining today
                    </span>{" "}
                    <span>
                      Resets in:{" "}
                      {stats.dailyLimit.resetTimeLabel ||
                        `${stats.dailyLimit.resetInHours}h`}
                    </span>{" "}
                  </div>{" "}
                </div>
              )}{" "}
              {stats.categoryCounts && (
                <div className="space-y-2 select-none">
                  {" "}
                  <h5 className="text-[10px] font-bold uppercase tracking-wider text-[var(--ap-muted)]">
                    Action Category Count
                  </h5>{" "}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {" "}
                    <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                      {" "}
                      <Sparkles size={12} className="text-foreground" />{" "}
                      <span className="text-[var(--ap-muted)]">AI Chats:</span>{" "}
                      <strong className="text-white ml-auto">
                        {stats.categoryCounts.aiChat || 0}
                      </strong>{" "}
                    </div>{" "}
                    <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                      {" "}
                      <Image size={12} className="text-foreground" />{" "}
                      <span className="text-[var(--ap-muted)]">Image Gen:</span>{" "}
                      <strong className="text-white ml-auto">
                        {stats.categoryCounts.imageGen || 0}
                      </strong>{" "}
                    </div>{" "}
                    <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                      {" "}
                      <Compass size={12} className="text-foreground" />{" "}
                      <span className="text-[var(--ap-muted)]">
                        Tool Actions:
                      </span>{" "}
                      <strong className="text-white ml-auto">
                        {stats.categoryCounts.actions || 0}
                      </strong>{" "}
                    </div>{" "}
                  </div>{" "}
                </div>
              )}{" "}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-rose-400 py-4 select-none">
              {" "}
              <ShieldAlert size={13} /> Failed to retrieve stats. Make sure this
              guild has active metrics logged.{" "}
            </div>
          )}{" "}
        </div>
      )}{" "}
    </div>
  );
}
