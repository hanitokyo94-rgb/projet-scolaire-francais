// Dependency-free standard 5-field cron support: minute hour day-of-month month day-of-week.
// Only the subset needed by the scheduler: "*", lists "a,b", ranges "a-b", steps "*/n".
// Evaluated in the host process local time.

function parseField(field: string, min: number, max: number): Set<number> {
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const seg = part.trim();
    if (seg === "*") {
      for (let i = min; i <= max; i++) out.add(i);
      continue;
    }
    const stepMatch = seg.match(/^(\*|\d+(?:-\d+)?)\/(\d+)$/);
    if (stepMatch) {
      const step = parseInt(stepMatch[2], 10);
      let lo = min, hi = max;
      if (stepMatch[1] !== "*") {
        const r = stepMatch[1].split("-");
        lo = parseInt(r[0], 10);
        hi = r[1] !== undefined ? parseInt(r[1], 10) : max;
      }
      for (let i = lo; i <= hi; i += step) if (i >= min && i <= max) out.add(i);
      continue;
    }
    const rangeMatch = seg.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const lo = parseInt(rangeMatch[1], 10);
      const hi = parseInt(rangeMatch[2], 10);
      for (let i = lo; i <= hi; i++) if (i >= min && i <= max) out.add(i);
      continue;
    }
    const n = parseInt(seg, 10);
    if (!isNaN(n) && n >= min && n <= max) out.add(n);
  }
  return out;
}

interface ParsedCron {
  minute: Set<number>;
  hour: Set<number>;
  dom: Set<number>;
  month: Set<number>;
  dow: Set<number>;
}

export function parseCron(expr: string): ParsedCron | null {
  if (!expr || typeof expr !== "string") return null;
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  try {
    return {
      minute: parseField(parts[0], 0, 59),
      hour: parseField(parts[1], 0, 23),
      dom: parseField(parts[2], 1, 31),
      month: parseField(parts[3], 1, 12),
      dow: parseField(parts[4], 0, 6), // 0 = Sunday
    };
  } catch {
    return null;
  }
}

/** True if `date` matches the cron expression at minute granularity. */
export function matchesCron(expr: string, date: Date = new Date()): boolean {
  const p = parseCron(expr);
  if (!p) return false;
  const domMatch = p.dom.has(date.getDate());
  const dowMatch = p.dow.has(date.getDay());
  // Standard cron: if both DOM and DOW are restricted, match if EITHER matches.
  const domRestricted = !isFull(p.dom, 1, 31);
  const dowRestricted = !isFull(p.dow, 0, 6);
  const dayOk =
    domRestricted && dowRestricted ? domMatch || dowMatch : domMatch && dowMatch;
  return (
    p.minute.has(date.getMinutes()) &&
    p.hour.has(date.getHours()) &&
    p.month.has(date.getMonth() + 1) &&
    dayOk
  );
}

function isFull(set: Set<number>, min: number, max: number): boolean {
  return set.size >= max - min + 1;
}

/** Next run time strictly after `from`, scanning minute-by-minute up to ~366 days. */
export function nextRun(expr: string, from: Date = new Date()): number | null {
  const p = parseCron(expr);
  if (!p) return null;
  const d = new Date(from.getTime());
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const limit = 366 * 24 * 60; // minutes
  for (let i = 0; i < limit; i++) {
    if (matchesCron(expr, d)) return d.getTime();
    d.setMinutes(d.getMinutes() + 1);
  }
  return null;
}

export interface TaskSchedule {
  preset?: "hourly" | "daily" | "weekly" | "custom";
  time?: string; // "HH:MM"
  weekday?: number; // 0-6, Sunday=0
  cron?: string;
}

/** Compile a UI schedule preset into a cron expression (the source of truth). */
export function presetToCron(schedule: TaskSchedule): string {
  if (!schedule) return "0 * * * *";
  if (schedule.preset === "custom" && schedule.cron) return schedule.cron.trim();
  const [hh, mm] = (schedule.time || "09:00").split(":").map((x) => parseInt(x, 10));
  const h = isNaN(hh) ? 9 : hh;
  const m = isNaN(mm) ? 0 : mm;
  switch (schedule.preset) {
    case "hourly":
      return `${m} * * * *`;
    case "weekly": {
      const d = typeof schedule.weekday === "number" ? schedule.weekday : 0;
      return `${m} ${h} * * ${d}`;
    }
    case "daily":
    default:
      return `${m} ${h} * * *`;
  }
}
