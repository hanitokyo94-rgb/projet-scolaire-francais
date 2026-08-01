import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Trash2, Server, ArrowUpRight } from "lucide-react";
import { useLocation } from "wouter";
import { useChat } from "./chat-context";
import { guildIconUrl, getToken } from "./chat-utils";
export function GuildCard({
  guild,
  onSelect,
}: {
  guild: any;
  onSelect: () => void;
}) {
  const icon = guildIconUrl(guild);
  return (
    <button
      onClick={onSelect}
      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-background/50 border border-card-border/20 hover:border-orange-500/30 hover:bg-background/80 transition-all text-left group"
    >
      {" "}
      {icon ? (
        <img src={icon} alt="" className="w-8 h-8 rounded-full shrink-0" />
      ) : (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center shrink-0">
          <Server className="w-4 h-4 text-orange-500" />
        </div>
      )}{" "}
      <div className="flex-1 min-w-0">
        {" "}
        <div className="text-sm font-medium text-foreground truncate">
          {guild.name}
        </div>{" "}
        <div className="text-[11px] text-muted-foreground">
          ID: {guild.id}
        </div>{" "}
      </div>{" "}
      <ArrowUpRight className="w-4 h-4 text-muted-foreground shrink-0" />{" "}
    </button>
  );
}
export function AssistantSettings() {
  const {
    sessions,
    setSessions,
    currentId,
    setCurrentId,
    sessionsOpen,
    setSessionsOpen,
    showGuildPicker,
    setShowGuildPicker,
    guildPickerGuilds,
    newSession,
  } = useChat();
  const [, setLocation] = useLocation();
  return (
    <>
      {" "}
      {/* Sessions modal */}{" "}
      <AnimatePresence>
        {" "}
        {sessionsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          >
            {" "}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50"
              onClick={() => setSessionsOpen(false)}
            />{" "}
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full max-w-sm bg-card border border-card-border/50 rounded-2xl shadow-2xl overflow-hidden"
            >
              {" "}
              <div className="flex items-center justify-between px-5 py-4 border-b border-card-border/20">
                {" "}
                <h3 className="text-sm font-semibold text-foreground">
                  Chat Sessions
                </h3>{" "}
                <button
                  onClick={() => setSessionsOpen(false)}
                  className="w-7 h-7 rounded-lg hover:bg-card-border/15 flex items-center justify-center transition-colors"
                >
                  {" "}
                  <X className="w-4 h-4 text-muted-foreground" />{" "}
                </button>{" "}
              </div>{" "}
              <button
                onClick={() => {
                  newSession();
                  setSessionsOpen(false);
                }}
                className="flex items-center gap-2 mx-3 mt-3 px-3 py-2 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-500 text-sm hover:bg-orange-500/20 transition-all w-[calc(100%-1.5rem)]"
              >
                {" "}
                <Plus className="w-3.5 h-3.5" /> New Chat{" "}
              </button>{" "}
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-card-border/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50">
                {" "}
                {sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    No sessions yet
                  </p>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-sm ${s.id === currentId ? "bg-orange-500/10 text-orange-500 border border-orange-500/20" : "text-foreground hover:bg-card-border/10 border border-transparent"}`}
                      onClick={() => {
                        setCurrentId(s.id);
                        setSessionsOpen(false);
                      }}
                    >
                      {" "}
                      <div className="flex-1 min-w-0">
                        {" "}
                        <div className="truncate text-sm font-medium">
                          {s.title}
                        </div>{" "}
                        <div className="flex items-center gap-2 mt-0.5">
                          {" "}
                          <span className="text-[10px] text-muted-foreground opacity-60">
                            {" "}
                            {new Date(s.updatedAt).toLocaleDateString("ar-SA", {
                              month: "short",
                              day: "numeric",
                            })}{" "}
                          </span>{" "}
                          <span className="text-[10px] text-muted-foreground opacity-40">
                            {s.totalMessages !== undefined
                              ? s.totalMessages
                              : s.messages.length}{" "}
                            msg
                          </span>{" "}
                        </div>{" "}
                      </div>{" "}
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          const token = getToken();
                          if (!token) return;
                          try {
                            const res = await fetch(
                              `/api/ai/conversations/${s.id}`,
                              {
                                method: "DELETE",
                                headers: { Authorization: `Bearer ${token}` },
                              },
                            );
                            if (res.ok) {
                              const u = sessions.filter((x) => x.id !== s.id);
                              setSessions(u);
                              if (currentId === s.id)
                                setCurrentId(u[0]?.id || null);
                            }
                          } catch {}
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/15 transition-all"
                      >
                        {" "}
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />{" "}
                      </button>{" "}
                    </div>
                  ))
                )}{" "}
              </div>{" "}
            </motion.div>{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
      {/* Guild picker modal */}{" "}
      <AnimatePresence>
        {" "}
        {showGuildPicker && guildPickerGuilds.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          >
            {" "}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50"
              onClick={() => setShowGuildPicker(false)}
            />{" "}
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full max-w-md bg-card border border-card-border/50 rounded-2xl shadow-2xl overflow-hidden"
            >
              {" "}
              <div className="flex items-center justify-between px-5 py-4 border-b border-card-border/20">
                {" "}
                <h3 className="text-sm font-semibold text-foreground">
                  Select a Server
                </h3>{" "}
                <button
                  onClick={() => setShowGuildPicker(false)}
                  className="w-7 h-7 rounded-lg hover:bg-card-border/15 flex items-center justify-center transition-colors"
                >
                  {" "}
                  <X className="w-4 h-4 text-muted-foreground" />{" "}
                </button>{" "}
              </div>{" "}
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-card-border/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50">
                {" "}
                {guildPickerGuilds.map((g: any) => (
                  <GuildCard
                    key={g.id}
                    guild={g}
                    onSelect={() => {
                      setLocation(`/dashboard/${g.id}`);
                      setShowGuildPicker(false);
                    }}
                  />
                ))}{" "}
              </div>{" "}
            </motion.div>{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </>
  );
}
