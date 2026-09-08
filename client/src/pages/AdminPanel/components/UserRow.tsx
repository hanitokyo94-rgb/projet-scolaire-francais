import React from "react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Ban, Clock, ShieldCheck } from "@/components/ui/glass-icons";
export function UserRow({ u, setSelectedUser, setModType }: any) {
  const isBanned = u.banStatus?.isBanned;
  const isTimeout = isBanned && u.banStatus?.expiresAt;
  return (
    <div
      className={`ap-card p-4 flex items-start justify-between gap-4 rounded-xl relative overflow-hidden transition-all hover:bg-white/[0.01] ${isBanned ? "border-rose-500/25 bg-rose-500/[0.01]" : ""}`}
    >
      {" "}
      <div className="flex items-center gap-3 min-w-0">
        {" "}
        <div
          className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#E8380D]/10 flex items-center justify-center"
          style={{
            border: `1px solid ${isBanned ? "rgba(239, 68, 68, 0.2)" : "rgba(232, 56, 13, 0.2)"}`,
          }}
        >
          {" "}
          {u.avatarUrl ? (
            <img
              src={u.avatarUrl}
              alt={u.username}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-sm font-bold text-white/90">
              {u.initials}
            </span>
          )}{" "}
        </div>{" "}
        <div className="min-w-0">
          {" "}
          <h4 className="text-sm font-bold text-[var(--ap-text)] flex items-center gap-1.5 flex-wrap">
            {" "}
            {u.displayName || u.username}{" "}
            <span className="text-[10px] text-[var(--ap-muted)]">
              @{u.username}
            </span>{" "}
          </h4>{" "}
          <p
            className="text-[10px] font-mono text-[var(--ap-muted)] select-all text-left"
            dir="ltr"
          >
            {" "}
            {u.discordId}{" "}
          </p>{" "}
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            {" "}
            <span className="text-[9px] text-[var(--ap-muted)]">
              {" "}
              Seen:{" "}
              {u.lastSeenAt
                ? new Date(u.lastSeenAt).toLocaleDateString()
                : "Never"}{" "}
            </span>{" "}
            {isTimeout && (
              <span className="text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                {" "}
                <Clock size={8} /> Timed Out{" "}
              </span>
            )}{" "}
            {isBanned && !isTimeout && (
              <span className="text-[9px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                {" "}
                <Ban size={8} /> Banned{" "}
              </span>
            )}{" "}
            {!isBanned && (
              <span className="text-[9px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 select-none">
                {" "}
                <ShieldCheck size={8} /> Active{" "}
              </span>
            )}{" "}
          </div>{" "}
          {isBanned && u.banStatus?.reason && (
            <p className="text-[10px] text-rose-400 mt-1 italic truncate">
              {" "}
              Reason: {u.banStatus.reason}{" "}
            </p>
          )}{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex items-center gap-1.5 self-center shrink-0">
        {" "}
        {isBanned ? (
          <button
            className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 rounded-xl cursor-pointer transition"
            onClick={() => {
              setSelectedUser(u);
              setModType("unban");
            }}
            title="Lift Ban / Remove Timeout"
          >
            {" "}
            <Trash2 size={13} />{" "}
          </button>
        ) : (
          <>
            {" "}
            <button
              className="p-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/25 rounded-xl cursor-pointer transition"
              onClick={() => {
                setSelectedUser(u);
                setModType("timeout");
              }}
              title="Timeout User (Temp Ban)"
            >
              {" "}
              <Clock size={13} />{" "}
            </button>{" "}
            <button
              className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 rounded-xl cursor-pointer transition"
              onClick={() => {
                setSelectedUser(u);
                setModType("ban");
              }}
              title="Permanently Ban User"
            >
              {" "}
              <Ban size={13} />{" "}
            </button>{" "}
          </>
        )}{" "}
      </div>{" "}
    </div>
  );
}
