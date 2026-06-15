import React, { useState } from "react";
import { Search, Ban, Trash2, ShieldCheck, Clock, User } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { ConfirmDialog } from "./shared/ConfirmDialog";

export function UsersTab() {
  const api = useAdminApi();
  const { data: users = [], isLoading } = api.useAdminUsers();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  
  // Moderation state
  const [modType, setModType] = useState<"ban" | "timeout" | "unban" | null>(null);
  const [banReason, setBanReason] = useState("");
  const [timeoutDuration, setTimeoutDuration] = useState("1h"); // "1h" | "1d" | "1w" | "custom"
  const [customExpiry, setCustomExpiry] = useState("");

  const handleModerationAction = () => {
    if (!selectedUser || !modType) return;

    if (modType === "unban") {
      api.unbanUser.mutate(selectedUser.discordId, {
        onSuccess: () => {
          closeModModal();
          alert(`Successfully unbanned user ${selectedUser.username}`);
        },
        onError: (err: any) => alert(`Unban failed: ${err.message}`),
      });
    } else {
      // Ban or Timeout
      let expiresAt: string | undefined = undefined;
      const now = Date.now();
      
      if (modType === "timeout") {
        if (timeoutDuration === "1h") {
          expiresAt = new Date(now + 60 * 60 * 1000).toISOString();
        } else if (timeoutDuration === "1d") {
          expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();
        } else if (timeoutDuration === "1w") {
          expiresAt = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
        } else if (timeoutDuration === "custom" && customExpiry) {
          expiresAt = new Date(customExpiry).toISOString();
        }
      }

      api.banUser.mutate(
        {
          discordId: selectedUser.discordId,
          reason: banReason || `${modType === "timeout" ? "Timeout" : "Permanent Ban"} by administrator`,
          expiresAt,
        },
        {
          onSuccess: () => {
            closeModModal();
            alert(`User ${selectedUser.username} has been successfully ${modType === "timeout" ? "timed out" : "banned"}.`);
          },
          onError: (err: any) => alert(`Action failed: ${err.message}`),
        }
      );
    }
  };

  const closeModModal = () => {
    setSelectedUser(null);
    setModType(null);
    setBanReason("");
    setTimeoutDuration("1h");
    setCustomExpiry("");
  };

  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    return (
      u.username.toLowerCase().includes(term) ||
      (u.displayName && u.displayName.toLowerCase().includes(term)) ||
      u.discordId.includes(term)
    );
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search Bar & Header */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-2.5 text-[var(--ap-muted)]" />
          <input
            className="ap-input w-full pl-9 pr-4"
            placeholder="Search by username, nickname, or Discord ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="text-xs text-[var(--ap-muted)] bg-white/5 px-3 py-1.5 rounded-lg flex items-center justify-center shrink-0">
          Total Users: <strong className="text-white/90 ml-1">{users.length}</strong>
        </div>
      </div>

      {/* Users Grid */}
      {filteredUsers.length === 0 ? (
        <p className="text-center text-[var(--ap-muted)] py-16">No users found</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredUsers.map((u) => {
            const isBanned = u.banStatus?.isBanned;
            const isTimeout = isBanned && u.banStatus?.expiresAt;
            
            return (
              <div
                key={u.id}
                className={`ap-card p-4 flex items-start justify-between gap-4 rounded-xl relative overflow-hidden transition-all hover:bg-white/[0.01] ${
                  isBanned ? "border-rose-500/25 bg-rose-500/[0.01]" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Avatar */}
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#E8380D]/10 flex items-center justify-center" style={{ border: `1px solid ${isBanned ? "rgba(239, 68, 68, 0.2)" : "rgba(232, 56, 13, 0.2)"}` }}>
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt={u.username} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-sm font-bold text-white/90">{u.initials}</span>
                    )}
                  </div>

                  {/* Profile info */}
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[var(--ap-text)] flex items-center gap-1.5 flex-wrap">
                      {u.displayName || u.username}
                      <span className="text-[10px] text-[var(--ap-muted)]">@{u.username}</span>
                    </h4>
                    <p className="text-[10px] font-mono text-[var(--ap-muted)] select-all text-left" dir="ltr">
                      {u.discordId}
                    </p>

                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] text-[var(--ap-muted)]">
                        Seen: {u.lastSeenAt ? new Date(u.lastSeenAt).toLocaleDateString() : "Never"}
                      </span>
                      
                      {isTimeout && (
                        <span className="text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                          <Clock size={8} /> Timed Out
                        </span>
                      )}

                      {isBanned && !isTimeout && (
                        <span className="text-[9px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                          <Ban size={8} /> Banned
                        </span>
                      )}

                      {!isBanned && (
                        <span className="text-[9px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                          <ShieldCheck size={8} /> Active
                        </span>
                      )}
                    </div>

                    {isBanned && u.banStatus?.reason && (
                      <p className="text-[10px] text-rose-400 mt-1 italic truncate">
                        Reason: {u.banStatus.reason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Moderation Controls */}
                <div className="flex items-center gap-1.5 self-center shrink-0">
                  {isBanned ? (
                    <button
                      className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 rounded-xl cursor-pointer transition"
                      onClick={() => {
                        setSelectedUser(u);
                        setModType("unban");
                      }}
                      title="Lift Ban / Remove Timeout"
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : (
                    <>
                      <button
                        className="p-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/25 rounded-xl cursor-pointer transition"
                        onClick={() => {
                          setSelectedUser(u);
                          setModType("timeout");
                        }}
                        title="Timeout User (Temp Ban)"
                      >
                        <Clock size={13} />
                      </button>
                      <button
                        className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 rounded-xl cursor-pointer transition"
                        onClick={() => {
                          setSelectedUser(u);
                          setModType("ban");
                        }}
                        title="Permanently Ban User"
                      >
                        <Ban size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Moderation Modal / Confirmation Dialog */}
      {selectedUser && modType && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="ap-card max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-200 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-2xl">
            <h3 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2">
              {modType === "ban" && <><Ban className="text-rose-400" size={18} /> Permanently Ban User</>}
              {modType === "timeout" && <><Clock className="text-amber-500" size={18} /> Timeout User</>}
              {modType === "unban" && <><ShieldCheck className="text-emerald-400" size={18} /> Lift Ban / Timeout</>}
            </h3>

            <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl">
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#E8380D]/10 flex items-center justify-center shrink-0">
                {selectedUser.avatarUrl ? (
                  <img src={selectedUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-bold text-white">{selectedUser.initials}</span>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--ap-text)]">{selectedUser.displayName || selectedUser.username}</p>
                <p className="text-xs text-[var(--ap-muted)] font-mono">{selectedUser.discordId}</p>
              </div>
            </div>

            {modType !== "unban" && (
              <div className="space-y-4">
                {/* Timeout duration selection */}
                {modType === "timeout" && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-[var(--ap-muted)]">Timeout Duration</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "1 Hour", value: "1h" },
                        { label: "1 Day", value: "1d" },
                        { label: "1 Week", value: "1w" },
                        { label: "Custom", value: "custom" },
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`py-1.5 text-xs rounded-lg border transition ${
                            timeoutDuration === item.value
                              ? "bg-amber-500/20 text-amber-500 border-amber-500/40"
                              : "bg-transparent text-[var(--ap-muted)] border-white/5 hover:border-white/10"
                          }`}
                          onClick={() => setTimeoutDuration(item.value)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {timeoutDuration === "custom" && (
                      <input
                        type="datetime-local"
                        className="ap-input mt-2 text-xs"
                        value={customExpiry}
                        onChange={(e) => setCustomExpiry(e.target.value)}
                      />
                    )}
                  </div>
                )}

                {/* Reason */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[var(--ap-muted)]">Reason for Action</label>
                  <input
                    className="ap-input text-xs"
                    placeholder="Enter reason..."
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                  />
                </div>
              </div>
            )}

            {modType === "unban" && (
              <p className="text-xs text-[var(--ap-muted)] leading-relaxed">
                Are you sure you want to lift the active ban or timeout for this user? They will be immediately allowed to use the dashboard and interact with bot components.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
              <button
                type="button"
                className="ap-btn-ghost text-xs"
                onClick={closeModModal}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition cursor-pointer ${
                  modType === "unban"
                    ? "bg-emerald-600 hover:bg-emerald-500"
                    : modType === "timeout"
                    ? "bg-amber-600 hover:bg-amber-500"
                    : "bg-rose-600 hover:bg-rose-500"
                }`}
                onClick={handleModerationAction}
                disabled={
                  api.banUser.isPending ||
                  api.unbanUser.isPending ||
                  (modType === "timeout" && timeoutDuration === "custom" && !customExpiry)
                }
              >
                {api.banUser.isPending || api.unbanUser.isPending ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
