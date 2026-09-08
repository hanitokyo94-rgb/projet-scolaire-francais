import { Send, UserCheck, UserX } from "@/components/ui/glass-icons";
import { SectionCard } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { ActionList } from "../ActionList";
import { BRAND } from "../../../../styles";
import type { ButtonTabProps } from "../../types";

/**
 * The three workflow stages. Each holds an ordered action list the bot runs on
 * that event — this is a real engine, not a display: every kind offered maps to
 * something `runActions` executes.
 */
export function ButtonWorkflowTab({
  button,
  patch,
  roles,
  channels,
  readOnly,
}: ButtonTabProps) {
  const { t } = useTranslation();

  const stages = [
    {
      key: "onSubmit" as const,
      icon: <Send className="w-3.5 h-3.5" />,
      color: BRAND,
      title: t("app_on_submit"),
      desc: t("app_on_submit_desc"),
    },
    {
      key: "onAccept" as const,
      icon: <UserCheck className="w-3.5 h-3.5" />,
      color: "#10b981",
      title: t("app_on_accept"),
      desc: t("app_on_accept_desc"),
    },
    {
      key: "onDeny" as const,
      icon: <UserX className="w-3.5 h-3.5" />,
      color: "#ef4444",
      title: t("app_on_deny"),
      desc: t("app_on_deny_desc"),
    },
  ];

  return (
    // Three peer stages, so three columns — a 2-up grid would leave one stage
    // alone on a second row and imply it belongs to a different group.
    <div className="grid gap-4 items-start xl:grid-cols-3">
      {stages.map((s) => (
        <SectionCard
          key={s.key}
          icon={s.icon}
          iconColor={s.color}
          title={s.title}
          description={s.desc}
        >
          <ActionList
            actions={button[s.key]}
            onChange={(next) => patch(s.key, next)}
            roles={roles}
            channels={channels}
            readOnly={readOnly}
          />
        </SectionCard>
      ))}
    </div>
  );
}
