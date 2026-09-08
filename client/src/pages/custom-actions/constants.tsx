import { ToggleLeft } from "lucide-react";
import { MessageSquare, UserMinus, UserPlus } from "@/components/ui/glass-icons";
import { createComponentsV2Message } from "@shared/config/components-v2";

export const STEPS = [
  { id: 1, label: "المظهر", labelEn: "Appearance" },
  { id: 2, label: "الأزرار", labelEn: "Buttons" },
  { id: 3, label: "القوائم", labelEn: "Selects" },
  { id: 4, label: "الرياكشن", labelEn: "Reactions" },
  { id: 5, label: "الوجهة", labelEn: "Destination" },
];
export const ACTION_TYPES = [
  {
    id: "reply",
    labelAr: "رد تلقائي",
    labelEn: "Auto Reply",
    icon: <MessageSquare className="w-3.5 h-3.5" />,
  },
  {
    id: "give_role",
    labelAr: "إعطاء رتبة",
    labelEn: "Give Role",
    icon: <UserPlus className="w-3.5 h-3.5" />,
  },
  {
    id: "remove_role",
    labelAr: "سحب رتبة",
    labelEn: "Remove Role",
    icon: <UserMinus className="w-3.5 h-3.5" />,
  },
  {
    id: "toggle_role",
    labelAr: "تبديل رتبة",
    labelEn: "Toggle Role",
    icon: <ToggleLeft className="w-3.5 h-3.5" />,
  },
];
export const ROLE_ACTION_TYPES = [
  {
    id: "give_role",
    labelAr: "إعطاء رتبة",
    labelEn: "Give Role",
    icon: <UserPlus className="w-3.5 h-3.5" />,
  },
  {
    id: "remove_role",
    labelAr: "سحب رتبة",
    labelEn: "Remove Role",
    icon: <UserMinus className="w-3.5 h-3.5" />,
  },
  {
    id: "toggle_role",
    labelAr: "تبديل رتبة",
    labelEn: "Toggle Role",
    icon: <ToggleLeft className="w-3.5 h-3.5" />,
  },
];
export const BUTTON_STYLES = [
  { id: "Primary", hex: "#5865f2", bg: "bg-[#5865f2]" },
  { id: "Secondary", hex: "#4e5058", bg: "bg-[#4e5058]" },
  { id: "Success", hex: "#248046", bg: "bg-[#248046]" },
  { id: "Danger", hex: "#da373c", bg: "bg-[#da373c]" },
];
export const mkButton = () => ({
  id: Date.now().toString() + Math.random(),
  label: "Click Me",
  emoji: "✨",
  style: "Primary",
  actionType: "reply",
  reply: { content: "", ephemeral: true },
  roleId: "",
});
export const mkOption = () => ({
  id: Date.now().toString() + Math.random(),
  label: "Option",
  description: "",
  emoji: "⭐",
  actionType: "reply",
  reply: { content: "", ephemeral: true },
  roleId: "",
});
export const mkSelect = () => ({
  id: Date.now().toString() + Math.random(),
  placeholder: "Choose an option...",
  options: [mkOption()],
});
export const mkReaction = () => ({
  id: Date.now().toString() + Math.random(),
  emoji: "⭐",
  actionType: "toggle_role",
  roleId: "",
});
export const defaultConfig = (count: number) => ({
  name: `Action Panel #${count + 1}`,
  type: "embed",
  embeds: [
    {
      title: "Welcome!",
      description: "Use the buttons below to interact.",
      color: "#5865f2",
      author: { name: "", icon_url: "" },
      footer: { text: "", icon_url: "" },
      thumbnail: "",
      image: "",
    },
  ],
  content: "",
  componentsV2: createComponentsV2Message({ content: "## Welcome!\nUse the buttons below to interact.", color: "#5865f2" }),
  buttons: [],
  selects: [],
  reactions: [],
  targetChannel: "",
});
