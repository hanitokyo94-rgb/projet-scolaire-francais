import { useAdminApi } from "../hooks/useAdminApi";
import { OpCostsSection } from "./OpCostsSection";
import { ModelTiersSection } from "./ModelTiersSection";
import { TopUpPackagesSection } from "./TopUpPackagesSection";
export function PricingTab() {
  const api = useAdminApi();
  const { data: costsData, isLoading: loadingCosts } = api.useOpCosts();
  const { data: tiersData, isLoading: loadingTiers } = api.useModelTiers();
  const { data: packagesData, isLoading: loadingPackages } =
    api.useTopupPackages();
  const { data: modelsData } = api.useAIModels();
  const costs = costsData?.costs ?? [];
  const tiers = tiersData?.tiers ?? [];
  const packages = packagesData?.packages ?? [];
  const models = modelsData || [];
  const isLoading = loadingCosts || loadingTiers || loadingPackages;
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {" "}
      <OpCostsSection costs={costs} api={api} />{" "}
      <ModelTiersSection tiers={tiers} models={models} api={api} />{" "}
      <TopUpPackagesSection packages={packages} api={api} />{" "}
    </div>
  );
}
