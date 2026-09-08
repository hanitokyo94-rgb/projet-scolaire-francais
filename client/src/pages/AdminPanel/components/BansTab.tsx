import React, { useState } from "react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Ban, CheckCircle, XCircle } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
export function BansTab() {
  const api = useAdminApi();
  const [discordId, setDiscordId] = useState("");
  const [reason, setReason] = useState("");
  const { data: bans = [], isLoading } = api.useBans();
  const handleBan = () => {
    if (!discordId) return;
    api.banUser.mutate(
      { discordId, reason },
      {
        onSuccess: () => {
          setDiscordId("");
          setReason("");
        },
      },
    );
  };
  const handleUnban = (id: string) => {
    api.unbanUser.mutate(id);
  };
  return (
    <div className="space-y-6">
      {" "}
      {/* Ban form */}{" "}
      <div className="ap-card p-5 space-y-4 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl">
        {" "}
        <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
          {" "}
          <Ban size={15} /> Ban New User{" "}
        </h3>{" "}
        <div className="flex gap-3 flex-wrap">
          {" "}
          <input
            id="ban-discord-id"
            className="ap-input flex-1 min-w-[180px]"
            placeholder="Discord ID"
            value={discordId}
            onChange={(e) => setDiscordId(e.target.value)}
          />{" "}
          <input
            id="ban-reason"
            className="ap-input flex-1 min-w-[180px]"
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />{" "}
          <button
            id="ban-submit"
            className="ap-btn-danger shrink-0 cursor-pointer"
            disabled={!discordId || api.banUser.isPending}
            onClick={handleBan}
          >
            {" "}
            {api.banUser.isPending ? "Banning..." : "Ban User"}{" "}
          </button>{" "}
        </div>{" "}
        {api.banUser.isError && (
          <p className="text-red-400 text-xs">
            {String(api.banUser.error?.message)}
          </p>
        )}{" "}
      </div>{" "}
      {/* Bans list */}{" "}
      {isLoading ? (
        <div className="flex justify-center py-10">
          {" "}
          <div className="ap-spinner" />{" "}
        </div>
      ) : bans.length === 0 ? (
        <p className="text-center text-[var(--ap-muted)] py-10">
          No bans found
        </p>
      ) : (
        <div className="space-y-2">
          {" "}
          {bans.map((ban: any) => (
            <div
              key={ban.id}
              className="ap-card flex items-center gap-3 p-4 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl"
            >
              {" "}
              {ban.active ? (
                <XCircle size={16} className="text-red-400 shrink-0" />
              ) : (
                <CheckCircle size={16} className="text-emerald-400 shrink-0" />
              )}{" "}
              <div className="flex-1 min-w-0">
                {" "}
                <p className="text-sm font-mono text-[var(--ap-text)] select-all">
                  {ban.discordId}
                </p>{" "}
                {ban.reason && (
                  <p className="text-xs text-[var(--ap-muted)] truncate">
                    {ban.reason}
                  </p>
                )}{" "}
              </div>{" "}
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${ban.active ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}
              >
                {" "}
                {ban.active ? "Banned" : "Unbanned"}{" "}
              </span>{" "}
              {ban.active && (
                <button
                  className="ap-btn-ghost text-xs hover:border-red-500/50 hover:text-red-400 cursor-pointer"
                  onClick={() => handleUnban(ban.discordId)}
                  disabled={api.unbanUser.isPending}
                >
                  {" "}
                  <Trash2 size={13} /> Unban{" "}
                </button>
              )}{" "}
            </div>
          ))}{" "}
        </div>
      )}{" "}
    </div>
  );
}
