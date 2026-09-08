import type { ReactNode } from "react";
import { BadgeCheck, CalendarCheck, Gamepad2, Handshake, ShieldCheck, UserCog } from "@/components/ui/glass-icons";
import {
  newPanel,
  newButton,
  newQuestion,
  starterPanelMessage,
  MAX_QUESTIONS,
} from "./constants";
import type { Panel, PanelButton } from "./types";
import { createComponentsV2Message } from "@shared/config/components-v2";

export type TemplateId =
  | "staff"
  | "game_member"
  | "role_request"
  | "event_signup"
  | "partner"
  | "verification";

interface TemplateQuestion {
  textEn: string;
  textAr: string;
  type: "short" | "long";
  required: boolean;
}

export interface PanelTemplate {
  id: TemplateId;
  icon: ReactNode;
  /** Hex, so `${accent}18` tints work. */
  accent: string;
  /** CSS background used by the visual quick-start card. */
  background: string;
  nameEn: string;
  nameAr: string;
  descEn: string;
  descAr: string;
  buttonLabelEn: string;
  buttonLabelAr: string;
  buttonEmoji: string;
  /** Button defaults merged over `newButton()`. Never sets channel ids. */
  defaults?: Partial<
    Omit<PanelButton, "id" | "questions" | "label" | "emoji">
  >;
  /** At most MAX_QUESTIONS — Discord modals allow 5 text inputs. */
  questions: TemplateQuestion[];
}

const ICON_CLS = "w-5 h-5";

export const TEMPLATES: PanelTemplate[] = [
  {
    id: "staff",
    icon: <ShieldCheck className={ICON_CLS} />,
    accent: "#6366f1",
    background: "radial-gradient(circle at 78% 18%, rgba(129,140,248,0.9), transparent 34%), linear-gradient(135deg, #171329 0%, #312e81 52%, #0f172a 100%)",
    nameEn: "Staff Application",
    nameAr: "التقديم للإدارة",
    descEn: "Recruit moderators with experience and scenario questions.",
    descAr: "توظيف المشرفين مع أسئلة عن الخبرة والمواقف.",
    buttonLabelEn: "Apply for Staff",
    buttonLabelAr: "التقديم للإدارة",
    buttonEmoji: "🛡️",
    defaults: { blockAfterAccept: true },
    questions: [
      { textEn: "How old are you?", textAr: "كم عمرك؟", type: "short", required: true },
      {
        textEn: "What is your timezone and daily active hours?",
        textAr: "ما هي منطقتك الزمنية وساعات تواجدك اليومية؟",
        type: "short",
        required: true,
      },
      {
        textEn: "Describe your previous moderation experience.",
        textAr: "اشرح خبرتك السابقة في الإشراف.",
        type: "long",
        required: true,
      },
      {
        textEn: "Why should we pick you over other applicants?",
        textAr: "لماذا نختارك أنت من بين بقية المتقدمين؟",
        type: "long",
        required: true,
      },
      {
        textEn: "How would you handle a member breaking the rules?",
        textAr: "كيف ستتعامل مع عضو يخالف القوانين؟",
        type: "long",
        required: false,
      },
    ],
  },
  {
    id: "game_member",
    icon: <Gamepad2 className={ICON_CLS} />,
    accent: "#a855f7",
    background: "radial-gradient(circle at 18% 22%, rgba(216,180,254,0.78), transparent 30%), linear-gradient(135deg, #25133c 0%, #7e22ce 52%, #1e1b4b 100%)",
    nameEn: "Game Member",
    nameAr: "عضوية الفريق",
    descEn: "Recruit players — in-game identity, rank and availability.",
    descAr: "تجنيد اللاعبين — الهوية داخل اللعبة والرتبة والتواجد.",
    buttonLabelEn: "Join the Team",
    buttonLabelAr: "انضم للفريق",
    buttonEmoji: "🎮",
    defaults: { blockAfterAccept: true },
    questions: [
      { textEn: "What is your in-game name?", textAr: "ما هو اسمك داخل اللعبة؟", type: "short", required: true },
      { textEn: "What is your in-game ID / UID?", textAr: "ما هو معرفك داخل اللعبة؟", type: "short", required: true },
      { textEn: "What is your current rank or level?", textAr: "ما هي رتبتك أو مستواك الحالي؟", type: "short", required: true },
      { textEn: "How many hours do you play per week?", textAr: "كم ساعة تلعب أسبوعياً؟", type: "short", required: true },
      { textEn: "Which role do you main, and why?", textAr: "ما هو دورك الأساسي، ولماذا؟", type: "long", required: false },
    ],
  },
  {
    id: "role_request",
    icon: <UserCog className={ICON_CLS} />,
    accent: "#0ea5e9",
    background: "radial-gradient(circle at 74% 20%, rgba(125,211,252,0.84), transparent 32%), linear-gradient(135deg, #082f49 0%, #0369a1 52%, #172554 100%)",
    nameEn: "Role Request",
    nameAr: "طلب رتبة",
    descEn: "Let members request a specific role with proof.",
    descAr: "اسمح للأعضاء بطلب رتبة معينة مع إثبات.",
    buttonLabelEn: "Request a Role",
    buttonLabelAr: "اطلب رتبة",
    buttonEmoji: "🎭",
    questions: [
      { textEn: "Which role are you requesting?", textAr: "ما هي الرتبة التي تطلبها؟", type: "short", required: true },
      { textEn: "Why do you qualify for this role?", textAr: "لماذا تستحق هذه الرتبة؟", type: "long", required: true },
      { textEn: "Any proof or links to support your request?", textAr: "هل لديك إثباتات أو روابط تدعم طلبك؟", type: "long", required: false },
    ],
  },
  {
    id: "event_signup",
    icon: <CalendarCheck className={ICON_CLS} />,
    accent: "#f59e0b",
    background: "radial-gradient(circle at 24% 18%, rgba(253,224,71,0.8), transparent 30%), linear-gradient(135deg, #451a03 0%, #b45309 54%, #431407 100%)",
    nameEn: "Event Signup",
    nameAr: "التسجيل في حدث",
    descEn: "Collect entries for tournaments and events. Re-signup allowed.",
    descAr: "استقبال المشاركات في البطولات والأحداث. التسجيل المتكرر مسموح.",
    buttonLabelEn: "Sign Up",
    buttonLabelAr: "سجل الآن",
    buttonEmoji: "📅",
    defaults: { blockAfterAccept: false, blockAfterReject: false },
    questions: [
      { textEn: "Your name or tag", textAr: "اسمك أو المعرف الخاص بك", type: "short", required: true },
      { textEn: "Which event are you signing up for?", textAr: "في أي حدث تريد التسجيل؟", type: "short", required: true },
      { textEn: "Are you entering as a team or solo?", textAr: "هل تشارك كفريق أم بشكل فردي؟", type: "short", required: true },
      { textEn: "What is your availability?", textAr: "ما هي أوقات تواجدك؟", type: "short", required: true },
      { textEn: "Any notes for the organisers?", textAr: "هل لديك ملاحظات للمنظمين؟", type: "long", required: false },
    ],
  },
  {
    id: "partner",
    icon: <Handshake className={ICON_CLS} />,
    accent: "#10b981",
    background: "radial-gradient(circle at 78% 22%, rgba(110,231,183,0.82), transparent 32%), linear-gradient(135deg, #052e2b 0%, #047857 52%, #172554 100%)",
    nameEn: "Partner Inquiry",
    nameAr: "طلب شراكة",
    descEn: "Vet partnership requests from other servers and brands.",
    descAr: "فحص طلبات الشراكة من السيرفرات والعلامات الأخرى.",
    buttonLabelEn: "Apply for Partnership",
    buttonLabelAr: "تقديم طلب شراكة",
    buttonEmoji: "🤝",
    defaults: { blockAfterAccept: true },
    questions: [
      { textEn: "Server or brand name", textAr: "اسم السيرفر أو العلامة", type: "short", required: true },
      { textEn: "Permanent invite link", textAr: "رابط دعوة دائم", type: "short", required: true },
      { textEn: "How many members do you have?", textAr: "كم عدد أعضائكم؟", type: "short", required: true },
      { textEn: "What do you offer in this partnership?", textAr: "ما الذي تقدمونه في هذه الشراكة؟", type: "long", required: true },
      { textEn: "Best way to contact you", textAr: "أفضل طريقة للتواصل معك", type: "short", required: false },
    ],
  },
  {
    id: "verification",
    icon: <BadgeCheck className={ICON_CLS} />,
    accent: "#22c55e",
    background: "radial-gradient(circle at 22% 18%, rgba(187,247,208,0.78), transparent 30%), linear-gradient(135deg, #052e16 0%, #15803d 52%, #14532d 100%)",
    nameEn: "Verification",
    nameAr: "التحقق",
    descEn: "Screen new members before granting server access.",
    descAr: "فحص الأعضاء الجدد قبل منحهم صلاحية الدخول.",
    buttonLabelEn: "Verify Me",
    buttonLabelAr: "تحقق مني",
    buttonEmoji: "✅",
    defaults: { blockAfterAccept: true },
    questions: [
      { textEn: "Your full name or nickname", textAr: "اسمك الكامل أو لقبك", type: "short", required: true },
      { textEn: "How old are you?", textAr: "كم عمرك؟", type: "short", required: true },
      { textEn: "How did you find this server?", textAr: "كيف وجدت هذا السيرفر؟", type: "short", required: true },
      { textEn: "Do you accept the server rules?", textAr: "هل توافق على قوانين السيرفر؟", type: "short", required: true },
    ],
  },
];

/**
 * Builds a fresh panel from a template, localized to the active language. The
 * template's questions and settings land on the panel's single starter button —
 * the panel itself only owns the name, channel and message.
 */
export function panelFromTemplate(tpl: PanelTemplate, isAr: boolean): Panel {
  const name = isAr ? tpl.nameAr : tpl.nameEn;
  const label = isAr ? tpl.buttonLabelAr : tpl.buttonLabelEn;
  const title = `${tpl.buttonEmoji} ${name}`.trim();
  const description = `${isAr ? tpl.descAr : tpl.descEn}\n\n${
    isAr
      ? `اضغط على **${label}** بالأسفل للبدء.`
      : `Press **${label}** below to get started.`
  }`;
  const starter = starterPanelMessage(name, isAr, tpl.accent);
  return newPanel({
    name,
    message: {
      ...starter,
      title,
      description,
      componentsV2: createComponentsV2Message({
        content: `## ${title}\n${description}`,
        color: tpl.accent,
        footerText: starter.footerText,
        showTimestamp: starter.showTimestamp,
      }),
    },
    buttons: [
      newButton({
        ...tpl.defaults,
        label: isAr ? tpl.buttonLabelAr : tpl.buttonLabelEn,
        emoji: tpl.buttonEmoji,
        questions: tpl.questions
          .slice(0, MAX_QUESTIONS)
          .map((q) => newQuestion(isAr ? q.textAr : q.textEn, q.type, q.required)),
      }),
    ],
  });
}
