import {
  IntroContent,
  AddBotContent,
  FirstSetupContent,
} from "./sections/GettingStarted";
import {
  AiCreditsContent,
  ModelsContent,
  UsageContent,
} from "./sections/AICredits";
import {
  PlansContent,
  LimitsContent,
  MembershipContent,
  ActivateContent,
} from "./sections/PlansLimits";
import {
  ServerSetupContent,
  ProtectionContent,
  WelcomeContent,
  TicketsContent,
  ApplicationsContent,
  AutoroleContent,
  LevelsContent,
} from "./sections/ServerManagement";
import {
  AutoSystemsContent,
  CustomizeMsgContent,
  TempVoiceContent,
  SchedulerContent,
  CustomActionsContent,
  NotificationsContent,
  PermissionsContent,
  LogsContent,
  RollbackContent,
  MaxFeaturesContent,
} from "./sections/ServerManagement2";
import {
  FaqContent,
  PrivacyContent,
  TermsContent,
} from "./sections/FaqLegal";

export const CONTENT: Record<string, JSX.Element> = {
  // البداية
  intro: <IntroContent />,
  "add-bot": <AddBotContent />,
  "first-setup": <FirstSetupContent />,
  // الذكاء والرصيد
  "ai-credits": <AiCreditsContent />,
  models: <ModelsContent />,
  usage: <UsageContent />,
  // الباقات والفوترة
  plans: <PlansContent />,
  limits: <LimitsContent />,
  membership: <MembershipContent />,
  activate: <ActivateContent />,
  // إدارة السيرفر
  "server-setup": <ServerSetupContent />,
  protection: <ProtectionContent />,
  welcome: <WelcomeContent />,
  tickets: <TicketsContent />,
  applications: <ApplicationsContent />,
  autorole: <AutoroleContent />,
  levels: <LevelsContent />,
  autosystems: <AutoSystemsContent />,
  "customize-msg": <CustomizeMsgContent />,
  tempvoice: <TempVoiceContent />,
  scheduler: <SchedulerContent />,
  "custom-actions": <CustomActionsContent />,
  notifications: <NotificationsContent />,
  permissions: <PermissionsContent />,
  logs: <LogsContent />,
  rollback: <RollbackContent />,
  "max-features": <MaxFeaturesContent />,
  // المساعدة
  faq: <FaqContent />,
  // القانونية
  privacy: <PrivacyContent />,
  terms: <TermsContent />,
};
