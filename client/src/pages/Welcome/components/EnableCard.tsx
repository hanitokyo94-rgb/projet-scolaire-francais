import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { SectionCard } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";

// A SectionCard whose header carries an on/off Switch; the body collapses when
// the section is disabled. Used by every Welcome subsection so the enable
// affordance stays consistent across welcome/goodbye/greet/boost/image.
export function EnableCard({
  icon,
  iconColor,
  title,
  description,
  enabled,
  onEnabledChange,
  disabled,
  children,
}: {
  icon: ReactNode;
  iconColor: string;
  title: string;
  description: string;
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <SectionCard
      icon={icon}
      iconColor={iconColor}
      title={title}
      description={description}
      accent={enabled}
      actions={<Switch checked={enabled} onCheckedChange={onEnabledChange} disabled={disabled} className="data-[state=checked]:bg-orange-500" />}
    >
      <AnimatePresence initial={false}>
        {enabled && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-2 space-y-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </SectionCard>
  );
}
