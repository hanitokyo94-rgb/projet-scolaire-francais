import React from "react";

export type NavIcon = (p: { active?: boolean }) => React.ReactNode;
export interface NavEntry {
  title: string;
  url: string;
  icon: NavIcon;
  disabled?: boolean;
  requiredPerm?: string;
  children?: NavEntry[];
}
