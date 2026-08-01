import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
export function PanelSidebar({
  panels,
  activePanelId,
  setActivePanelId,
  addPanel,
  deletePanel,
  readOnly,
  O,
}: any) {
  const { t } = useTranslation();
  return (
    <div className="lg:col-span-3">
      {" "}
      <div className="rounded-2xl border border-card-border bg-card overflow-hidden">
        {" "}
        <div className="px-4 py-3 border-b border-card-border">
          {" "}
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {" "}
            {t("available_panels")}{" "}
          </p>{" "}
        </div>{" "}
        <div className="p-2 space-y-0.5">
          {" "}
          {panels.map((p: any) => {
            const active = p.id === activePanelId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePanelId(p.id)}
                className={[
                  "group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150",
                  active
                    ? "bg-[#E8380D]/10 text-foreground"
                    : "hover:bg-secondary text-muted-foreground",
                ].join(" ")}
                style={{
                  borderLeft: active
                    ? `2px solid ${O}`
                    : "2px solid transparent",
                }}
              >
                {" "}
                <ClipboardList
                  className={`w-4 h-4 flex-shrink-0 ${active ? "text-[#E8380D]" : ""}`}
                />{" "}
                <div className="flex-1 min-w-0">
                  {" "}
                  <p
                    className={`text-sm font-semibold truncate ${active ? "text-foreground" : ""}`}
                  >
                    {" "}
                    {p.name}{" "}
                  </p>{" "}
                  <p className="text-[10px] text-muted-foreground truncate">
                    {" "}
                    {p.questions.length} {t("questions")}{" "}
                  </p>{" "}
                </div>{" "}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePanel(p.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0"
                  >
                    {" "}
                    <Trash2 className="w-3.5 h-3.5" />{" "}
                  </button>
                )}{" "}
              </button>
            );
          })}{" "}
        </div>{" "}
        {!readOnly && (
          <div className="p-2 border-t border-card-border">
            {" "}
            <button
              type="button"
              onClick={addPanel}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
            >
              {" "}
              <Plus className="w-3.5 h-3.5" /> {t("add_panel")}{" "}
            </button>{" "}
          </div>
        )}{" "}
      </div>{" "}
    </div>
  );
}
