import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import type { AIModel } from "../types";
import { ConfirmDialog } from "./shared/ConfirmDialog";
import { ModelForm } from "./ModelRegistry/ModelForm";
import { ModelListItem } from "./ModelRegistry/ModelListItem";
export function ModelRegistryTab() {
  const api = useAdminApi();
  const { data: models = [], isLoading: modelsLoading } = api.useAIModels();
  const { data: providers = [], isLoading: providersLoading } =
    api.useAIProviders();
  const [showForm, setShowForm] = useState(false);
  const [editingModel, setEditingModel] = useState<AIModel | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const openAddForm = () => {
    setEditingModel(null);
    setShowForm(true);
  };
  const openEditForm = (m: AIModel) => {
    setEditingModel(m);
    setShowForm(true);
  };
  const handleSubmit = (data: Partial<AIModel>) => {
    if (editingModel) {
      api.updateModel.mutate(
        { id: editingModel.id, ...data },
        {
          onSuccess: () => {
            setShowForm(false);
            setEditingModel(null);
          },
          onError: (err: any) => alert(`Update failed: ${err.message}`),
        },
      );
    } else {
      api.createModel.mutate(data, {
        onSuccess: () => {
          setShowForm(false);
        },
        onError: (err: any) => alert(`Save failed: ${err.message}`),
      });
    }
  };
  const confirmDelete = () => {
    if (deleteId) {
      api.deleteModel.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
        onError: (err: any) => {
          alert(`Error: ${err.message}`);
          setDeleteId(null);
        },
      });
    }
  };
  if (modelsLoading || providersLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {" "}
      <div className="flex justify-between items-center flex-wrap gap-3">
        {" "}
        <button
          className="ap-btn-ghost flex items-center gap-1.5 hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
          onClick={openAddForm}
        >
          {" "}
          <Plus size={14} /> Register New Model{" "}
        </button>{" "}
        <div className="text-xs text-[var(--ap-muted)] bg-white/5 px-3 py-1.5 rounded-lg flex gap-3">
          {" "}
          <span>
            {" "}
            Models: <strong>{models.length}</strong>{" "}
          </span>{" "}
          <span>
            {" "}
            Enabled:{" "}
            <strong>{models.filter((m) => m.isEnabled).length}</strong>{" "}
          </span>{" "}
          <span>
            {" "}
            VIP Only:{" "}
            <strong>
              {models.filter((m) => m.accessLevel === "vip").length}
            </strong>{" "}
          </span>{" "}
        </div>{" "}
      </div>{" "}
      {showForm && (
        <ModelForm
          editingModel={editingModel}
          providers={providers}
          onSubmit={handleSubmit}
          onCancel={() => setShowForm(false)}
          isPending={api.createModel.isPending || api.updateModel.isPending}
        />
      )}{" "}
      {/* Models list */}{" "}
      <div className="space-y-3">
        {" "}
        {models.map((m) => (
          <ModelListItem
            key={m.id}
            model={m}
            providers={providers}
            onEdit={openEditForm}
            onDelete={setDeleteId}
            isDeletePending={api.deleteModel.isPending}
          />
        ))}{" "}
      </div>{" "}
      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete AI Model"
        message="Are you sure you want to permanently delete this model from the system registry?"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />{" "}
    </div>
  );
}
