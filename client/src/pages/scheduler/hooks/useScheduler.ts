import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import type { Task } from "../types";

export function useScheduler(guildId: string | undefined) {
  const { toast } = useToast();
  const { t, isAr } = useTranslation();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const tRes = await api.get(`/scheduler/${guildId}`).catch(() => ({ data: [] }));
      setTasks(Array.isArray(tRes.data) ? tRes.data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [guildId]);

  useEffect(() => {
    if (!guildId) return;
    const iv = setInterval(async () => {
      try {
        const tRes = await api.get(`/scheduler/${guildId}`);
        if (Array.isArray(tRes.data)) setTasks(tRes.data);
      } catch { /* ignore */ }
    }, 20000);
    return () => clearInterval(iv);
  }, [guildId]);

  const newTask = (): Task => ({
    id: "",
    name: t("new_task"),
    enabled: false,
    schedule: { preset: "daily", time: "21:00", weekday: 0, cron: "" },
    kind: "action",
    action: "say",
    params: { channelId: "", message: "" },
    prompt: "",
    lastRunAt: 0,
    nextRunAt: 0,
  });

  const saveTask = async (task: Task) => {
    if (!guildId) return;
    setSaving(true);
    try {
      await api.post(`/scheduler/${guildId}`, { task });
      toast({ title: "✅ " + t("task_saved") });
      setEditing(null);
      await load();
    } catch {
      toast({ variant: "destructive", title: t("save_failed") });
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = async (task: Task, enabled: boolean) => {
    if (!guildId) return;
    setTasks((p) => p.map((item) => (item.id === task.id ? { ...item, enabled } : item)));
    try {
      await api.patch(`/scheduler/${guildId}/${task.id}`, { enabled });
    } catch {
      setTasks((p) => p.map((item) => (item.id === task.id ? { ...item, enabled: !enabled } : item)));
      toast({ variant: "destructive", title: t("update_failed") });
    }
  };

  const deleteTask = async (task: Task) => {
    if (!guildId) return;
    try {
      await api.delete(`/scheduler/${guildId}/${task.id}`);
      setTasks((p) => p.filter((item) => item.id !== task.id));
      toast({ title: t("task_deleted") });
    } catch {
      toast({ variant: "destructive", title: t("delete_failed") });
    }
  };

  return {
    tasks,
    loading,
    saving,
    editing,
    setEditing,
    expanded,
    setExpanded,
    newTask,
    saveTask,
    toggleTask,
    deleteTask,
  };
}
