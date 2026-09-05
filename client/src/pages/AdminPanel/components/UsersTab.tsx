import React, { useState } from "react";
import { useAdminApi } from "../hooks/useAdminApi";
import { UserFilters } from "./UserFilters";
import { UserRow } from "./UserRow";
import { UserModModal } from "./UserModModal";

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
          reason:
            banReason ||
            `${modType === "timeout" ? "Timeout" : "Permanent Ban"} by administrator`,
          expiresAt,
        },
        {
          onSuccess: () => {
            closeModModal();
            alert(
              `User ${selectedUser.username} has been successfully ${
                modType === "timeout" ? "timed out" : "banned"
              }.`
            );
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

  const filteredUsers = users.filter((u: any) => {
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
    <div className="space-y-4">
      <UserFilters
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        totalUsers={users.length}
      />

      {filteredUsers.length === 0 ? (
        <p className="text-center text-[var(--ap-muted)] py-10 text-sm">
          No users found
        </p>
      ) : (
        <div className="space-y-2">
          {filteredUsers.map((u: any) => (
            <UserRow
              key={u.discordId}
              u={u}
              setSelectedUser={setSelectedUser}
              setModType={setModType}
            />
          ))}
        </div>
      )}

      {selectedUser && modType && (
        <UserModModal
          selectedUser={selectedUser}
          modType={modType}
          closeModModal={closeModModal}
          handleModerationAction={handleModerationAction}
          api={api}
          timeoutDuration={timeoutDuration}
          setTimeoutDuration={setTimeoutDuration}
          customExpiry={customExpiry}
          setCustomExpiry={setCustomExpiry}
          banReason={banReason}
          setBanReason={setBanReason}
        />
      )}
    </div>
  );
}
