import * as React from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  IconAmbulance,
  IconArrowBack,
  IconBag,
  IconChevronForward,
  IconMinus,
  IconPlus,
  IconPulse,
} from "@/components/Icons";
import { fmtTime, type Activity, type Tag, type Target, type TargetKind } from "@/lib/app";

/** Lifts toasts above a page's docked action bar (phones) while it is mounted. */
export function useDockOffset(px: number) {
  React.useEffect(() => {
    document.documentElement.style.setProperty("--dock", `${px}px`);
    return () => {
      document.documentElement.style.removeProperty("--dock");
    };
  }, [px]);
}

// ---- Layout ----------------------------------------------------------------

export function PageHeader({
  kicker,
  title,
  back,
  actions,
  children,
}: {
  kicker?: React.ReactNode;
  title: React.ReactNode;
  back?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-5">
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

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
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

export function TagChip({ tag, className }: { tag: Pick<Tag, "name" | "color">; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border-[1.5px] px-2 py-0.5 text-[12px] font-bold leading-tight",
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
          <button
            key={t._id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((id) => id !== t._id) : [...value, t._id])}
            className={cn(
              "inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-md border-[1.5px] px-3 text-[13px] font-bold transition-colors",
              on ? "border-brand bg-tint text-brand" : "border-line bg-white text-muted hover:text-ink",
            )}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: TAG_SWATCH[t.color] }} />
            {t.name}
          </button>
        );
      })}
    </div>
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
  if (count === 0) return <Badge variant="success">{full}</Badge>;
  return (
    <Badge variant="danger">
      <span className="num">{count}</span> {count === 1 ? "חוסר" : "חוסרים"}
    </Badge>
  );
}

export function TargetRow({ target, sub }: { target: Target; sub?: React.ReactNode }) {
  return (
    <Link
      to={`/r/${target.id}`}
      className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[#fff7f8] active:bg-paper"
    >
      <TargetIcon kind={target.kind} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">{target.name}</p>
        <p className="truncate text-xs text-muted">{sub ?? (target.station || "ללא שיוך")}</p>
      </div>
      <CountBadge count={target.shortages.length} full={target.kind === "driver" ? "התיק מלא" : "מלא"} />
      <IconChevronForward className="shrink-0 text-base text-muted" />
    </Link>
  );
}

// ---- Quantity stepper --------------------------------------------------------------

export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n) || min));
  return (
    <div className="inline-flex items-center gap-1.5" dir="ltr">
      <button
        type="button"
        className="btn btn-secondary w-[38px] px-0"
        aria-label="הפחתה"
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        <IconMinus className="text-base" />
      </button>
      <input
        className="input num w-[60px] px-1 text-center text-base font-extrabold"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="כמות"
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          onChange(Number.isFinite(n) && n > 0 ? Math.min(max, n) : min);
        }}
      />
      <button
        type="button"
        className="btn btn-secondary w-[38px] px-0"
        aria-label="הוספה"
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        <IconPlus className="text-base" />
      </button>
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

export function ActivityRow({ a }: { a: Activity }) {
  const where = [a.record_name, a.item_name, a.quantity ? `כמות ${a.quantity}` : ""]
    .filter(Boolean)
    .join(" · ");
  const showDetail =
    a.detail && !["פתיחת חוסר", "הושלם", "נמחק מהחוסרים הפעילים"].includes(a.detail);
  return (
    <li className="flex gap-3 px-4 py-3">
      <span className={cn("mt-[7px] h-2 w-2 shrink-0 rounded-full", ACTION_DOT[a.action])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-bold">{a.member_name}</span>{" "}
          <span className="text-muted">{ACTION_LABEL[a.action]}</span>
        </p>
        <p className="mt-0.5 text-[13px] break-words">{where}</p>
        {showDetail && (
          // "2 → 3" reads backwards in RTL; flip the arrow so old→new reads right to left.
          <p className="mt-0.5 text-xs break-words text-muted">{a.detail.replace(/→/g, "←")}</p>
        )}
      </div>
      <time className="num shrink-0 pt-0.5 text-xs font-semibold text-muted">{fmtTime(a.at)}</time>
    </li>
  );
}
