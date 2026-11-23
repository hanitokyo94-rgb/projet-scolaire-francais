import React from "react";
import { Ban, Clock, ShieldCheck } from "@/components/ui/glass-icons";
import { DateTimePicker } from "@/components/date-time";
export function UserModModal({
  selectedUser,
  modType,
  closeModModal,
  handleModerationAction,
  api,
  timeoutDuration,
  setTimeoutDuration,
  customExpiry,
  setCustomExpiry,
  banReason,
  setBanReason,
}: any) {
  if (!selectedUser || !modType) return null;
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      {" "}
      <div className="ap-card max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-200 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-2xl">
        {" "}
        <h3 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2">
          {" "}
          {modType === "ban" && (
            <>
              <Ban className="text-rose-400" size={18} /> Permanently Ban User
            </>
          )}{" "}
          {modType === "timeout" && (
            <>
              <Clock className="text-amber-500" size={18} /> Timeout User
            </>
          )}{" "}
          {modType === "unban" && (
            <>
              <ShieldCheck className="text-emerald-400" size={18} /> Lift Ban /
              Timeout
            </>
          )}{" "}
        </h3>{" "}
        <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl">
          {" "}
          <div className="w-10 h-10 rounded-lg overflow-hidden bg-[hsl(var(--foreground)/0.08)] flex items-center justify-center shrink-0">
            {" "}
            {selectedUser.avatarUrl ? (
              <img
                src={selectedUser.avatarUrl}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-white">
                {selectedUser.initials}
              </span>
            )}{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="text-sm font-semibold text-[var(--ap-text)]">
              {selectedUser.displayName || selectedUser.username}
            </p>{" "}
            <p className="text-xs text-[var(--ap-muted)] font-mono">
              {selectedUser.discordId}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        {modType !== "unban" && (
          <div className="space-y-4">
            {" "}
            {/* Timeout duration selection */}{" "}
            {modType === "timeout" && (
              <div className="flex flex-col gap-1.5">
                {" "}
                <label className="text-xs font-semibold text-[var(--ap-muted)]">
                  Timeout Duration
                </label>{" "}
                <div className="grid grid-cols-4 gap-2">
                  {" "}
                  {[
                    { label: "1 Hour", value: "1h" },
                    { label: "1 Day", value: "1d" },
                    { label: "1 Week", value: "1w" },
                    { label: "Custom", value: "custom" },
                  ].map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={`py-1.5 text-xs rounded-[10px] border transition ${timeoutDuration === item.value ? "bg-amber-500/20 text-amber-500 border-amber-500/40" : "bg-transparent text-[var(--ap-muted)] border-white/5 hover:border-white/10"}`}
                      onClick={() => setTimeoutDuration(item.value)}
                    >
                      {" "}
                      {item.label}{" "}
                    </button>
                  ))}{" "}
                </div>{" "}
                {timeoutDuration === "custom" && (
                  <DateTimePicker
                    value={customExpiry}
                    onChange={(v) => setCustomExpiry(v)}
                    placeholder="Select expiry date & time"
                    className="mt-2"
                  />
                )}{" "}
              </div>
            )}{" "}
            {/* Reason */}{" "}
            <div className="flex flex-col gap-1.5">
              {" "}
              <label className="text-xs font-semibold text-[var(--ap-muted)]">
                Reason for Action
              </label>{" "}
              <input
                className="ap-input text-xs"
                placeholder="Enter reason..."
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
              />{" "}
            </div>{" "}
          </div>
        )}{" "}
        {modType === "unban" && (
          <p className="text-xs text-[var(--ap-muted)] leading-relaxed">
            {" "}
            Are you sure you want to lift the active ban or timeout for this
            user? They will be immediately allowed to use the dashboard and
            interact with bot components.{" "}
          </p>
        )}{" "}
        <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
          {" "}
          <button
            type="button"
            className="ap-btn-ghost text-xs"
            onClick={closeModModal}
          >
            {" "}
            Cancel{" "}
          </button>{" "}
          <button
            type="button"
            className={`px-4 py-2 text-xs font-semibold text-white rounded-[10px] transition cursor-pointer ${modType === "unban" ? "bg-emerald-600 hover:bg-emerald-500" : modType === "timeout" ? "bg-amber-600 hover:bg-amber-500" : "bg-rose-600 hover:bg-rose-500"}`}
            onClick={handleModerationAction}
            disabled={
              api.banUser.isPending ||
              api.unbanUser.isPending ||
              (modType === "timeout" &&
                timeoutDuration === "custom" &&
                !customExpiry)
            }
          >
            {" "}
            {api.banUser.isPending || api.unbanUser.isPending
              ? "Processing..."
              : "Confirm"}{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
