import React from "react";
import { Search } from "@/components/ui/glass-icons";
export function UserFilters({
  searchTerm,
  setSearchTerm,
  totalUsers,
}: {
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  totalUsers: number;
}) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
      {" "}
      <div className="relative flex-1 max-w-md">
        {" "}
        <Search
          size={16}
          className="absolute left-3 top-2.5 text-[var(--ap-muted)]"
        />{" "}
        <input
          className="ap-input w-full pl-9 pr-4"
          placeholder="Search by username, nickname, or Discord ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />{" "}
      </div>{" "}
      <div className="text-xs text-[var(--ap-muted)] bg-white/5 px-3 py-1.5 rounded-lg flex items-center justify-center shrink-0">
        {" "}
        Total Users:{" "}
        <strong className="text-white/90 ml-1">{totalUsers}</strong>{" "}
      </div>{" "}
    </div>
  );
}
