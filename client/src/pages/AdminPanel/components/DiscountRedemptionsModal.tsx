import { X } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
interface RedemptionsModalProps {
  code: string;
  onClose: () => void;
}
export function DiscountRedemptionsModal({
  code,
  onClose,
}: RedemptionsModalProps) {
  const api = useAdminApi();
  const { data, isLoading } = api.useDiscountRedemptions(code);
  const redemptions = data?.redemptions ?? [];
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      {" "}
      <div className="ap-card max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        {" "}
        <div className="flex items-center justify-between mb-4">
          {" "}
          <h3 className="text-lg font-bold text-[var(--ap-text)]">
            {" "}
            Redemptions: <code className="text-sm">{code}</code>{" "}
          </h3>{" "}
          <button onClick={onClose}>
            {" "}
            <X
              size={20}
              className="text-[var(--ap-muted)] hover:text-[var(--ap-text)]"
            />{" "}
          </button>{" "}
        </div>{" "}
        {isLoading ? (
          <div className="flex justify-center py-10">
            {" "}
            <div className="ap-spinner" />{" "}
          </div>
        ) : redemptions.length === 0 ? (
          <p className="text-center text-[var(--ap-muted)] py-10">
            No redemptions yet
          </p>
        ) : (
          <div className="space-y-2">
            {" "}
            {redemptions.map((r: any, i: number) => (
              <div key={i} className="p-3 rounded-lg bg-white/3 text-xs">
                {" "}
                <div className="grid grid-cols-3 gap-2">
                  {" "}
                  <div>
                    {" "}
                    <span className="text-[var(--ap-muted)]">User:</span>{" "}
                    <code className="text-[var(--ap-text)]">
                      {r.userId || "—"}
                    </code>{" "}
                  </div>{" "}
                  <div>
                    {" "}
                    <span className="text-[var(--ap-muted)]">Guild:</span>{" "}
                    <code className="text-[var(--ap-text)]">
                      {r.guildId || "—"}
                    </code>{" "}
                  </div>{" "}
                  <div>
                    {" "}
                    <span className="text-[var(--ap-muted)]">Used:</span>{" "}
                    <span className="text-[var(--ap-text)]">
                      {" "}
                      {new Date(r.usedAt).toLocaleString()}{" "}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>
        )}{" "}
      </div>{" "}
    </div>
  );
}
