import * as React from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ChoiceChip, IconLabel, ListRow } from "@/components/kit";
import { IconAmbulance, IconArrowBack, IconBag, IconMinus, IconPlus, IconPulse } from "@/components/Icons";
import { fmtStampDay, fmtTime, type Activity, type Tag, type Target, type TargetKind } from "@/lib/app";

// ---- Layout ----------------------------------------------------------------

export function PageHeader({
  kicker,
  title,
  back,
  actions,
  children,
  className,
}: {
  kicker?: React.ReactNode;
  title: React.ReactNode;
  back?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-5", className)}>
      {back && (
        <Link to={back} className="btn-ghost -ms-2.5 mb-1 h-8 px-2.5 text-[13px]">
          <IconArrowBack className="text-base" />
          חזרה
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {kicker && <p className="kicker mb-1 text-brand">{kicker}</p>}
          <h1 className="text-[26px] leading-tight md:text-3xl">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 flex min-h-[34px] items-center justify-between gap-2">
      <h2 className="kicker text-muted">{children}</h2>
      {action}
    </div>
  );
}

/** `bare` drops the card frame — for empty results inside a sheet. */
export function EmptyState({
  title,
  body,
  icon,
  bare = false,
}: {
  title: string;
  body?: string;
  icon?: React.ReactNode;
  bare?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", !bare && "card")}>
      {icon && <div className="mb-3 text-3xl text-success">{icon}</div>}
      <p className="text-base font-extrabold">{title}</p>
      {body && <p className="mt-1 max-w-[32ch] text-sm text-muted">{body}</p>}
    </div>
  );
}

export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-muted">
        <img src="/favicon.svg" alt="" className="h-12 w-12 animate-pulse rounded-xl" />
        <span className="text-sm font-semibold">טוען…</span>
      </div>
    </div>
  );
}

// ---- Tags --------------------------------------------------------------------

export const TAG_COLORS = ["berry", "amber", "violet", "sky", "teal", "slate"] as const;
export type TagColor = (typeof TAG_COLORS)[number];

const TAG_STYLE: Record<string, string> = {
  berry: "border-[#f9a8d4] bg-[#fdf2f8] text-[#9d174d]",
  amber: "border-[#fcd34d] bg-[#fffbeb] text-[#92400e]",
  violet: "border-[#c4b5fd] bg-[#f5f3ff] text-[#5b21b6]",
  sky: "border-[#7dd3fc] bg-[#f0f9ff] text-[#075985]",
  teal: "border-[#5eead4] bg-[#f0fdfa] text-[#115e59]",
  slate: "border-[#cbd5e1] bg-[#f8fafc] text-[#334155]",
};
export const TAG_SWATCH: Record<string, string> = {
  berry: "#db2777",
  amber: "#d97706",
  violet: "#7c3aed",
  sky: "#0284c7",
  teal: "#0d9488",
  slate: "#64748b",
};

export function TagChip({
  tag,
  size = "md",
  className,
}: {
  tag: Pick<Tag, "name" | "color">;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border-[1.5px] py-0.5 font-bold leading-tight",
        size === "sm" ? "px-1.5 text-[11px]" : "px-2 text-[12px]",
        TAG_STYLE[tag.color] ?? TAG_STYLE.slate,
        className,
      )}
    >
      {tag.name}
    </span>
  );
}

/** Multi-select as toggle chips — selected = accent tint, like every other selection. */
export function TagPicker({
  tags,
  value,
  onChange,
}: {
  tags: Tag[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((t) => {
        const on = value.includes(t._id);
        return (
          <ChoiceChip
            key={t._id}
            selected={on}
            onClick={() => onChange(on ? value.filter((id) => id !== t._id) : [...value, t._id])}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: TAG_SWATCH[t.color] }} />
            {t.name}
          </ChoiceChip>
        );
      })}
    </div>
  );
}

/** A row of small tag chips (lists). */
export function TagChips({ tags }: { tags: Pick<Tag, "_id" | "name" | "color">[] }) {
  if (!tags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <TagChip key={t._id} tag={t} size="sm" />
      ))}
    </span>
  );
}

// ---- Targets -----------------------------------------------------------------

export function TargetIcon({ kind, className }: { kind: TargetKind; className?: string }) {
  const Icon = kind === "ambulance" ? IconAmbulance : kind === "als" ? IconPulse : IconBag;
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-line bg-paper text-xl text-ink",
        className,
      )}
    >
      <Icon />
    </span>
  );
}

export function CountBadge({ count, full = "מלא" }: { count: number; full?: string }) {
  if (count === 0) return <Badge variant="success" className="shrink-0">{full}</Badge>;
  return (
    <Badge variant="danger" className="shrink-0">
      <span className="num">{count}</span> {count === 1 ? "חוסר" : "חוסרים"}
    </Badge>
  );
}

/** A record or driver kit in any list: tile, name, subtitle, shortage badge. */
export function TargetRow({ target, sub }: { target: Target; sub?: React.ReactNode }) {
  return (
    <ListRow
      to={`/r/${target.id}`}
      compact
      chevron
      leading={<TargetIcon kind={target.kind} />}
      title={target.name}
      meta={sub ?? (target.station || "ללא שיוך")}
      trailing={<CountBadge count={target.shortages.length} full={target.kind === "driver" ? "התיק מלא" : "מלא"} />}
    />
  );
}

// ---- Quantity stepper --------------------------------------------------------------

/**
 * Quantity −/+ with a typed field, kept within min–max. `size="row"` is the
 * compact version that fits a 64px list row; `itemName` puts the item in the
 * buttons' accessible names and tooltips ("הגדלת כמות מסכת חמצן").
 * A cleared field stays empty while it has focus and calls `onChange` with
 * nothing; leaving it shows `value` again.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  size = "default",
  itemName,
  disabled = false,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  size?: "default" | "row";
  itemName?: string;
  disabled?: boolean;
}) {
  const [cleared, setCleared] = React.useState(false);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n) || min));
  const row = size === "row";
  const step = (delta: -1 | 1) => {
    const label = itemName
      ? `${delta < 0 ? "הקטנת כמות" : "הגדלת כמות"} ${itemName}`
      : delta < 0
        ? "הפחתה"
        : "הוספה";
    return (
      <IconLabel label={label} tooltip={!!itemName}>
        <button
          type="button"
          className={cn("btn btn-secondary px-0", row ? "h-9 w-9" : "w-[38px]")}
          disabled={disabled || (delta < 0 ? value <= min : value >= max)}
          onClick={() => {
            setCleared(false);
            onChange(clamp(value + delta));
          }}
        >
          {delta < 0 ? <IconMinus className="text-base" /> : <IconPlus className="text-base" />}
        </button>
      </IconLabel>
    );
  };
  return (
    <div className={cn("inline-flex shrink-0 items-center", row ? "gap-1" : "gap-1.5")} dir="ltr">
      {step(-1)}
      <input
        className={cn(
          "input num px-1 text-center font-extrabold",
          row ? "h-9 w-[52px] text-[15px]" : "w-[60px] text-base",
        )}
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={itemName ? `כמות ${itemName}` : "כמות"}
        disabled={disabled}
        value={cleared ? "" : value}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => setCleared(false)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          setCleared(!digits);
          if (digits) onChange(clamp(Number(digits)));
        }}
      />
      {step(1)}
    </div>
  );
}

// ---- Activity ----------------------------------------------------------------------

export const ACTION_LABEL: Record<Activity["action"], string> = {
  create: "הוסיף/ה חוסר",
  update: "עדכן/ה כמות",
  complete: "סימן/ה כהושלם",
  delete: "מחק/ה חוסר",
  export: "ייצוא הודעה",
  admin: "עדכון ניהולי",
};

const ACTION_DOT: Record<Activity["action"], string> = {
  create: "bg-brand",
  update: "bg-[#d97706]",
  complete: "bg-success",
  delete: "bg-danger",
  export: "bg-[#0284c7]",
  admin: "bg-[#64748b]",
};

/** Time, plus the day when the list has no day headings. Digits isolated, words not. */
function Stamp({ ms, withDay }: { ms: number; withDay: boolean }) {
  const day = fmtStampDay(ms);
  return (
    <time className="inline-flex gap-1">
      {withDay && <span className={/\d/.test(day) ? "num" : undefined}>{day}</span>}
      <span className="num">{fmtTime(ms)}</span>
    </time>
  );
}

/**
 * One activity entry. History shows full rows under day headings (time only);
 * `compact` rows (Home) are exactly 64px and carry the day in the stamp.
 */
export function ActivityRow({ a, compact = false }: { a: Activity; compact?: boolean }) {
  const where = [a.record_name, a.item_name, a.quantity ? `כמות ${a.quantity}` : ""]
    .filter(Boolean)
    .join(" · ");
  const showDetail =
    a.detail && !["פתיחת חוסר", "הושלם", "נמחק מהחוסרים הפעילים"].includes(a.detail);
  // "2 → 3" reads backwards in RTL; flip the arrow so old→new reads right to left.
  const detail = showDetail ? a.detail.replace(/→/g, "←") : "";
  return (
    <ListRow
      compact={compact}
      marker={<span className={cn("h-2 w-2 rounded-full", ACTION_DOT[a.action])} aria-hidden />}
      title={
        <>
          {a.member_name} <span className="font-normal text-muted">{ACTION_LABEL[a.action]}</span>
        </>
      }
      aside={<Stamp ms={a.at} withDay={compact} />}
      meta={
        compact ? (
          <>
            <span className="text-ink">{where}</span>
            {detail && ` · ${detail}`}
          </>
        ) : (
          <>
            <span className="block text-ink">{where}</span>
            {detail && <span className="mt-0.5 block">{detail}</span>}
          </>
        )
      }
    />
  );
}
