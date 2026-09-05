import React, { useState } from "react";
import { useAdminApi, apiFetch } from "../hooks/useAdminApi";
import { GuildRow } from "./GuildRow";
import { GrantPlanDialog } from "./GrantPlanDialog";

export function GuildsTab() {
  const api = useAdminApi();
  const { data: guilds = [], isLoading } = api.useGuilds();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempNote, setTempNote] = useState("");
  const [grantDialogOpen, setGrantDialogOpen] = useState(false);
  const [grantGuildId, setGrantGuildId] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("monthly");
  const [selectedDuration, setSelectedDuration] = useState(30);

  // Usage stats state
  const [expandedUsageId, setExpandedUsageId] = useState<string | null>(null);
  const [usageStats, setUsageStats] = useState<Record<string, any>>({});
  const [loadingUsageId, setLoadingUsageId] = useState<string | null>(null);

  const handleToggle = (guildId: string, botEnabled: boolean) => {
    api.updateGuildConfig.mutate({ guildId, botEnabled });
  };

  const handleSaveNote = (guildId: string) => {
    api.updateGuildConfig.mutate(
      { guildId, adminNote: tempNote },
      {
        onSuccess: () => {
          setEditingId(null);
          setTempNote("");
        },
      }
    );
  };

  const openGrantDialog = (guildId: string) => {
    setGrantGuildId(guildId);
    setSelectedPlan("monthly");
    setSelectedDuration(30);
    setGrantDialogOpen(true);
  };

  const handleGrantPlan = () => {
    if (!grantGuildId) return;
    api.updateGuildPlan.mutate(
      {
        guildId: grantGuildId,
        plan: selectedPlan,
        durationDays: selectedDuration,
      },
      {
        onSuccess: () => {
          alert("Guild plan updated successfully!");
          setGrantDialogOpen(false);
          setGrantGuildId(null);
        },
        onError: (err: any) =>
          alert(`Failed to update plan: ${err.message}`),
      }
    );
  };

  const toggleUsage = async (guildId: string) => {
    if (expandedUsageId === guildId) {
      setExpandedUsageId(null);
      return;
    }
    setExpandedUsageId(guildId);

    // Fetch if not already loaded or cached
    if (!usageStats[guildId]) {
      setLoadingUsageId(guildId);
      try {
        const data = await apiFetch(`/api/usage/${guildId}`);
        setUsageStats((prev) => ({ ...prev, [guildId]: data }));
      } catch (err) {
        console.error("Failed to fetch usage statistics:", err);
      } finally {
        setLoadingUsageId(null);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {guilds.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16 text-sm">
          No guilds configured yet
        </p>
      )}
      {guilds.map((g: any) => (
        <GuildRow
          key={g.id}
          g={g}
          editingId={editingId}
          setEditingId={setEditingId}
          tempNote={tempNote}
          setTempNote={setTempNote}
          handleSaveNote={handleSaveNote}
          openGrantDialog={openGrantDialog}
          api={api}
          toggleUsage={toggleUsage}
          expandedUsageId={expandedUsageId}
          loadingUsageId={loadingUsageId}
          usageStats={usageStats}
          handleToggle={handleToggle}
        />
      ))}

      <GrantPlanDialog
        grantDialogOpen={grantDialogOpen}
        setGrantDialogOpen={setGrantDialogOpen}
        selectedPlan={selectedPlan}
        setSelectedPlan={setSelectedPlan}
        selectedDuration={selectedDuration}
        setSelectedDuration={setSelectedDuration}
        handleGrantPlan={handleGrantPlan}
        api={api}
      />
    </div>
  );
}
