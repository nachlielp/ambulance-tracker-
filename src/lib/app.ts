import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type Snapshot = NonNullable<FunctionReturnType<typeof api.app.snapshot>>;
export type Shortage = Snapshot["shortages"][number];
export type Tag = Snapshot["tags"][number];
export type CatalogItem = Snapshot["catalog"][number];
export type Activity = FunctionReturnType<typeof api.activity.list>[number];

export type TargetKind = "ambulance" | "als" | "driver";

/** Anything that can hold shortages: an ambulance, an ALS kit, or a driver's personal kit. */
export type Target = {
  id: string;
  kind: TargetKind;
  name: string;
  station: string;
  tagIds: string[];
  category: "bls" | "als";
  canEdit: boolean;
  mine: boolean;
  shortages: Shortage[];
};

export const KIND_LABEL: Record<TargetKind, string> = {
  ambulance: "אמבולנס",
  als: "ציוד ALS",
  driver: "תיק כונן",
};

export const kitName = (memberName: string) => `תיק הכונן — ${memberName}`;

export function buildTargets(snap: Snapshot): Target[] {
  const byRecord = new Map<string, Shortage[]>();
  for (const s of snap.shortages) {
    const list = byRecord.get(s.record_id) ?? [];
    list.push(s);
    byRecord.set(s.record_id, list);
  }
  const records: Target[] = snap.records.map((r) => ({
    id: r._id,
    kind: r.kind,
    name: r.name,
    station: r.station,
    tagIds: r.tag_ids,
    category: r.kind === "als" ? "als" : "bls",
    canEdit: true, // the server only returns records this member may edit
    mine: false,
    shortages: byRecord.get(r._id) ?? [],
  }));
  const kits: Target[] = snap.drivers.map((d) => ({
    id: d._id,
    kind: "driver",
    name: kitName(d.member_name),
    station: d.member_name,
    tagIds: [],
    category: "bls",
    canEdit: d.member_id === snap.me.member_id,
    mine: d.member_id === snap.me.member_id,
    shortages: byRecord.get(d._id) ?? [],
  }));
  return [...records, ...kits];
}

export const heCompare = (a: string, b: string) => a.localeCompare(b, "he", { numeric: true });

/** Shortage-heavy first, then by name — the order the team reads lists in. */
export const byCountThenName = (a: Target, b: Target) =>
  b.shortages.length - a.shortages.length || heCompare(a.name, b.name);

export function errorMessage(err: unknown) {
  if (err instanceof ConvexError) return String(err.data);
  return "משהו השתבש — נסו שוב";
}

/** The server's error for a shortage that's gone: a teammate deleted it meanwhile (convex/shortages.ts). */
export const isShortageGone = (err: unknown) => err instanceof ConvexError && err.data === "החוסר כבר לא קיים";

// ---- Dates (always Israel time, whatever the device says) -----------------

const TZ = "Asia/Jerusalem";
const dateFmt = new Intl.DateTimeFormat("he-IL", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("he-IL", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const weekdayFmt = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, weekday: "long" });
const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false });

export const fmtDate = (ms: number) => dateFmt.format(ms).replace(/\//g, ".");
export const fmtTime = (ms: number) => timeFmt.format(ms);
export const fmtWeekday = (ms: number) => weekdayFmt.format(ms);

export function fmtDay(ms: number, now = Date.now()) {
  const d = fmtDate(ms);
  if (d === fmtDate(now)) return "היום";
  if (d === fmtDate(now - 86_400_000)) return "אתמול";
  return `${fmtWeekday(ms)} · ${d}`;
}

/** Day part of a stamp: "היום", "אתמול", or "26.11". */
export function fmtStampDay(ms: number, now = Date.now()) {
  const day = fmtDay(ms, now);
  return day.includes("·") ? fmtDate(ms).slice(0, 5) : day;
}

/** One stamp format everywhere: "היום 06:04", "אתמול 22:10", "26.11 06:04". */
export const fmtWhen = (ms: number, now = Date.now()) => `${fmtStampDay(ms, now)} ${fmtTime(ms)}`;

export function greeting(now = Date.now()) {
  const h = Number(hourFmt.format(now));
  if (h >= 5 && h < 12) return "בוקר טוב";
  if (h >= 12 && h < 17) return "צהריים טובים";
  if (h >= 17 && h < 22) return "ערב טוב";
  return "לילה טוב";
}

// ---- WhatsApp export -------------------------------------------------------

export type ExportMode = "byRecord" | "unified";
export type ExportFooter = { date: boolean; time: boolean; count: boolean };

/** The message the team pastes into its WhatsApp group (same format as the POC). */
export function buildExportText(
  targets: Target[],
  mode: ExportMode,
  footer: ExportFooter,
  now = Date.now(),
) {
  const blocks: string[] = [];
  if (mode === "byRecord") {
    for (const t of targets) {
      const lines = [...t.shortages]
        .sort((a, b) => heCompare(a.item_name, b.item_name))
        .map((s) => `- ${s.item_name} - ${s.quantity}`);
      blocks.push([`*${t.name}*`, ...lines].join("\n"));
    }
  } else {
    const merged = new Map<string, number>();
    for (const t of targets) {
      for (const s of t.shortages) merged.set(s.item_name, (merged.get(s.item_name) ?? 0) + s.quantity);
    }
    const lines = [...merged.entries()]
      .sort(([a], [b]) => heCompare(a, b))
      .map(([name, qty]) => `- ${name} - ${qty}`);
    blocks.push(['*סה"כ מאוחד*', ...lines].join("\n"));
  }
  const meta = [
    footer.date && fmtDate(now),
    footer.time && fmtTime(now),
    footer.count && `${targets.length} רשומות`,
  ].filter(Boolean);
  if (meta.length) blocks.push(meta.join(" · "));
  return blocks.join("\n\n");
}

/** Copy, with a fallback for browsers that block the async clipboard API. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// ---- Search ----------------------------------------------------------------

/** Loose Hebrew match: ignores quotes/geresh variants, case and extra spaces. */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/["'״׳`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
