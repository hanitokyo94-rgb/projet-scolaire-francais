import { useAdminUsersHook } from "./useAdminUsers";
import { useAdminGuildsHook } from "./useAdminGuilds";
import { useAdminAIHook } from "./useAdminAI";
import { useAdminLavalinkHook } from "./useAdminLavalink";
import { useAdminConfigHook } from "./useAdminConfig";
import { useAdminBillingHook } from "./useAdminBilling";
import { useAdminPremiumGatesHook } from "./useAdminPremiumGates";

export { apiFetch, authHeaders } from "./core";

export function useAdminApi() {
  const users = useAdminUsersHook();
  const guilds = useAdminGuildsHook();
  const ai = useAdminAIHook();
  const lavalink = useAdminLavalinkHook();
  const config = useAdminConfigHook();
  const billing = useAdminBillingHook();
  const premiumGates = useAdminPremiumGatesHook();

  return {
    ...users,
    ...guilds,
    ...ai,
    ...lavalink,
    ...config,
    ...billing,
    ...premiumGates,
  };
}
