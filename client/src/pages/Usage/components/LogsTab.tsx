import {
  classifyActivity,
  formatDate,
  getActivityColor,
  getActivityLabel,
  ACTIVITY_FILTERS,
} from "../constants";
import { X } from "lucide-react";
interface Props {
  isAr: boolean;
  activityFilter: string;
  setActivityFilter: (v: string) => void;
  allActivity: any[];
  filteredActivity: any[];
  colors: { sub: string; text: string; border: string };
}
export function LogsTab({
  isAr,
  activityFilter,
  setActivityFilter,
  allActivity,
  filteredActivity,
  colors,
}: Props) {
  const subText = colors.sub;
  const border = colors.border;
  const textPrimary = colors.text;
  return (
    <div className="space-y-3">
      {" "}
      <div className="flex items-center gap-2 flex-wrap">
        {" "}
        {ACTIVITY_FILTERS.map((f) => (
          <button
            key={f.key}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border transition-all"
            style={{
              background:
                activityFilter === f.key ? f.color + "20" : "transparent",
              borderColor: activityFilter === f.key ? f.color : border,
              color: activityFilter === f.key ? f.color : subText,
            }}
            onClick={() => setActivityFilter(f.key)}
            data-testid={`filter-${f.key}`}
          >
            {" "}
            {activityFilter === f.key && f.key !== "all" && (
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: f.color }}
              />
            )}{" "}
            {f.label}{" "}
            {activityFilter === f.key && f.key !== "all" && (
              <X
                className={`w-3 h-3 ${isAr ? "mr-0.5" : "ml-0.5"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActivityFilter("all");
                }}
              />
            )}{" "}
          </button>
        ))}{" "}
      </div>{" "}
      <div
        className="border rounded-xl overflow-hidden"
        style={{ borderColor: border }}
      >
        {" "}
        {filteredActivity.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: subText }}>
            {" "}
            لا يوجد نشاط بعد{" "}
          </div>
        ) : (
          filteredActivity.map((item: any, i: number) => {
            const type = classifyActivity(item);
            const color = getActivityColor(type);
            const label = getActivityLabel(type);
            return (
              <div
                key={i}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors"
                style={{
                  borderBottom:
                    i < filteredActivity.length - 1
                      ? `1px solid ${border}`
                      : "none",
                }}
                data-testid={`log-row-${i}`}
              >
                {" "}
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: color + "18" }}
                >
                  {" "}
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: color }}
                  />{" "}
                </div>{" "}
                <div className="flex-1 min-w-0">
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <span
                      className="text-xs px-1.5 py-0.5 rounded font-medium"
                      style={{ background: color + "18", color }}
                    >
                      {" "}
                      {label}{" "}
                    </span>{" "}
                    <p
                      className="text-sm truncate"
                      style={{ color: textPrimary }}
                    >
                      {" "}
                      {item.detail || item.action}{" "}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
                <p className="text-xs shrink-0" style={{ color: subText }}>
                  {" "}
                  {item.timestamp ? formatDate(item.timestamp) : "—"}{" "}
                </p>{" "}
              </div>
            );
          })
        )}{" "}
      </div>{" "}
    </div>
  );
}
