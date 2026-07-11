import type { Dispatch, SetStateAction } from "react";
import type { TicketConfig } from "../../constants";

export interface GuildEntity {
  id: string;
  name: string;
}

export interface StepProps {
  config: TicketConfig;
  setConfig: Dispatch<SetStateAction<TicketConfig>>;
  roles: GuildEntity[];
  channels: GuildEntity[];
  categories: GuildEntity[];
  guildId: string;
  readOnly: boolean;
}
