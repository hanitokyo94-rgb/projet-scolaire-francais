import {
  IntroContent,
  AddBotContent,
  FirstSetupContent,
} from "./sections/GettingStarted";
import {
  AgentOverviewContent,
  ChannelsContent,
  RolesContent,
  MembersContent,
  MessagesContent,
  MusicContent,
  LevelsContent,
} from "./sections/AgentFeatures";
import {
  ServerSetupContent,
  ProtectionContent,
  WelcomeContent,
  TicketsContent,
  AutoroleContent,
  LevelsPageContent,
  RollbackContent,
} from "./sections/ServerFeatures";
import {
  CodexOverviewContent,
  CodexBuildContent,
} from "./sections/CodexFeatures";
import {
  PlansContent,
  PrivacyContent,
  TermsContent,
  ActivateProContent,
} from "./sections/LegalAndPlans";
export const CONTENT: Record<string, JSX.Element> = {
  intro: <IntroContent />,
  "add-bot": <AddBotContent />,
  "first-setup": <FirstSetupContent />,
  "agent-overview": <AgentOverviewContent />,
  channels: <ChannelsContent />,
  roles: <RolesContent />,
  members: <MembersContent />,
  messages: <MessagesContent />,
  music: <MusicContent />,
  levels: <LevelsContent />,
  "server-setup": <ServerSetupContent />,
  protection: <ProtectionContent />,
  welcome: <WelcomeContent />,
  tickets: <TicketsContent />,
  autorole: <AutoroleContent />,
  levelspage: <LevelsPageContent />,
  rollback: <RollbackContent />,
  "codex-overview": <CodexOverviewContent />,
  "codex-build": <CodexBuildContent />,
  plans: <PlansContent />,
  privacy: <PrivacyContent />,
  terms: <TermsContent />,
  "activate-pro": <ActivateProContent />,
};
