/**
 * App-level layout primitives. Every list, tab strip, search box, chip and
 * docked bar in the app comes from here, so they look and behave the same.
 *
 * Row rule: a leading *tile* (40px icon / quantity box / checkbox) is centered
 * vertically; a small *marker* (status dot, ✓) sits on the title's first line.
 * Every row is at least 64px tall; `compact` rows are exactly 64px.
 * Desktop (768px+) rows can carry their actions on the row (`desktopActions`);
 * phones tap the row instead.
 * Rows carry data-ui tags so the consistency audit (convex-clerk-pwa
 * scripts/ui-audit.mjs) can measure every list in the app.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { IconChevronForward, IconSearch } from "@/components/Icons";

// ---- Lists -------------------------------------------------------------------

export function ListCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return <ul className={cn("card divide-y-[1.5px] divide-line overflow-hidden", className)}>{children}</ul>;
}

type RowTarget =
  | { to: string; onClick?: never; label?: never }
  | { onClick: () => void; to?: never; label?: never }
  /** The whole row is a <label> — for rows that wrap a checkbox or switch. */
  | { label: true; to?: never; onClick?: never }
  | { to?: never; onClick?: never; label?: never };

export type ListRowProps = RowTarget & {
  /** 40px tile, vertically centered. */
  leading?: React.ReactNode;
  /** Small mark (dot, ✓), aligned to the title's first line. */
  marker?: React.ReactNode;
  title: React.ReactNode;
  /** End of the title line — times, short stamps. */
  aside?: React.ReactNode;
  meta?: React.ReactNode;
  /** Extra block under the meta line (e.g. tag chips). Not shown in compact rows. */
  extra?: React.ReactNode;
  /** Inside the tappable area, vertically centered (badges, switches). */
  trailing?: React.ReactNode;
  /** Separate control outside the tappable area, on every screen (e.g. the phone ✓). */
  action?: React.ReactNode;
  /**
   * Row buttons shown on desktop only (768px+). While they show, the row body
   * is inert (no link, click, hover or chevron); phones keep the tap target.
   */
  desktopActions?: React.ReactNode;
  chevron?: boolean;
  /** Exactly 64px, single-line title and meta. */
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
};

export function ListRow(props: ListRowProps) {
  const { leading, marker, title, aside, meta, extra, trailing, action, compact, ariaLabel, className } = props;
  const isDesktop = useIsDesktop();
  const actions = isDesktop && props.desktopActions ? props.desktopActions : null;
  const target: RowTarget = actions ? {} : props;
  const chevron = props.chevron && !actions;
  const interactive = !!(target.to || target.onClick || target.label);
  const body = (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex items-center gap-3">
        {leading}
        <span className="flex min-w-0 flex-1 items-start gap-3">
          {marker && (
            <span data-ui="row-marker" className="flex h-5 shrink-0 items-center">
              {marker}
            </span>
          )}
          <span className="block min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span
                data-ui="row-title"
                className={cn(
                  "block min-w-0 flex-1 text-[15px] leading-5 font-bold",
                  compact ? "truncate" : "break-words",
                )}
              >
                {title}
              </span>
              {aside && <span className="shrink-0 text-xs font-semibold text-muted">{aside}</span>}
            </span>
            {meta && (
              <span
                data-ui="row-meta"
                className={cn(
                  "mt-0.5 block text-xs leading-4 text-muted",
                  compact ? "truncate" : "break-words",
                )}
              >
                {meta}
              </span>
            )}
          </span>
        </span>
        {trailing}
        {chevron && <IconChevronForward className="shrink-0 text-base text-muted" />}
      </span>
      {/* Full row width under the title, starting where the title starts. */}
      {extra && !compact && <span className={cn("mt-1.5 block", leading && "ps-[52px]")}>{extra}</span>}
    </span>
  );
  const cls = cn(
    "flex min-w-0 flex-1 items-center gap-3 text-start",
    compact ? "h-16" : "min-h-16 py-3",
    action || actions ? "ps-4 pe-2" : "px-4",
    interactive && "cursor-pointer transition-colors hover:bg-hover active:bg-paper",
  );
  return (
    <li data-ui="row" data-compact={compact || undefined} className={cn("flex items-center", className)}>
      {target.to ? (
        <Link to={target.to} className={cls} aria-label={ariaLabel}>
          {body}
        </Link>
      ) : target.onClick ? (
        <button type="button" onClick={target.onClick} className={cls} aria-label={ariaLabel}>
          {body}
        </button>
      ) : target.label ? (
        <label className={cls} aria-label={ariaLabel}>
          {body}
        </label>
      ) : (
        <div className={cls}>{body}</div>
      )}
      {actions && (
        <div data-ui="row-actions" className="flex shrink-0 items-center gap-1 pe-3">
          {actions}
        </div>
      )}
      {action && <div className="shrink-0 pe-3">{action}</div>}
    </li>
  );
}

/**
 * Names an icon-only button: `label` becomes the child's accessible name and,
 * unless `tooltip` is false, its hover tooltip. The one place that pairs them.
 */
export function IconLabel({
  label,
  tooltip = true,
  children,
}: {
  label: string;
  tooltip?: boolean;
  children: React.ReactElement;
}) {
  if (!tooltip) return <Slot aria-label={label}>{children}</Slot>;
  return (
    <Tooltip>
      <TooltipTrigger asChild aria-label={label}>
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

const ROW_ACTION_TONE = {
  neutral: "text-muted",
  /** Green, for a positive action such as ✓ done. */
  success: "text-success",
  danger: "btn-ghost-danger",
} as const;

/**
 * Icon-only row button (desktop row actions). `label` is the accessible name
 * and the tooltip, and should name the item: "עריכת מסכת חמצן".
 */
export function RowAction({
  label,
  onClick,
  disabled,
  tone = "neutral",
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: keyof typeof ROW_ACTION_TONE;
  children: React.ReactNode;
}) {
  return (
    <IconLabel label={label}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "btn-ghost h-10 w-10 shrink-0 cursor-pointer p-0 text-lg disabled:cursor-default disabled:opacity-50",
          ROW_ACTION_TONE[tone],
        )}
      >
        {children}
      </button>
    </IconLabel>
  );
}

/** Settings-style row: label + hint, switch at the end. Same height rules as ListRow. */
export function SwitchRow({
  title,
  hint,
  checked,
  onCheckedChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <ListRow
      label
      compact={!hint}
      title={title}
      meta={hint}
      trailing={<Switch checked={checked} onCheckedChange={onCheckedChange} />}
    />
  );
}

// ---- Choice controls ---------------------------------------------------------------

export type SegmentOption<T extends string> = { value: T; label: string; count?: number };

/** Equal-width segmented control. `tabs` switches views; `radio` picks a value. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  kind = "tabs",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentOption<T>[];
  kind?: "tabs" | "radio";
  className?: string;
}) {
  return (
    <div
      role={kind === "tabs" ? "tablist" : "radiogroup"}
      className={cn("grid gap-1 rounded-lg border-[1.5px] border-line bg-white p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role={kind === "tabs" ? "tab" : "radio"}
            aria-selected={kind === "tabs" ? active : undefined}
            aria-checked={kind === "radio" ? active : undefined}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1 text-[12px] font-bold transition-colors min-[360px]:text-[13px]",
              active ? "bg-tint text-brand" : "text-muted hover:bg-paper-dark hover:text-ink",
            )}
          >
            <span className="truncate">{o.label}</span>
            {o.count !== undefined && (
              <span className="num hidden text-[11px] opacity-70 min-[360px]:inline">{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Toggle chip — filters and multi-select. Selected = accent tint, like every selection. */
export function ChoiceChip({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border-[1.5px] px-3 text-[13px] font-bold transition-colors",
        selected ? "border-brand bg-tint text-brand" : "border-line bg-white text-muted hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export const SearchField = React.forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    label?: string;
    className?: string;
  }
>(function SearchField({ value, onChange, placeholder, label = "חיפוש", className }, ref) {
  return (
    <div className={cn("relative", className)}>
      <IconSearch className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-base text-muted" />
      <input
        ref={ref}
        className="input ps-9"
        type="search"
        enterKeyHint="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
      />
    </div>
  );
});

// ---- Bars --------------------------------------------------------------------

/** Sticks under the app header on phones (tabs, filters, search); static from md up. */
export function StickyBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky top-[calc(56px+env(safe-area-inset-top))] z-30 -mx-[18px] mb-4 bg-paper/95 px-[18px] py-2 backdrop-blur-sm md:static md:mx-0 md:bg-transparent md:px-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

const DOCK_HEIGHT = 62;

/** Primary actions docked above the tab bar on phones (thumb zone). Hidden from md up. */
export function DockBar({ children }: { children: React.ReactNode }) {
  // Lift toasts above the bar while it is mounted.
  React.useEffect(() => {
    document.documentElement.style.setProperty("--dock", `${DOCK_HEIGHT}px`);
    return () => {
      document.documentElement.style.removeProperty("--dock");
    };
  }, []);
  return (
    <>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 border-t-[1.5px] border-line bg-paper/95 px-[18px] py-3 backdrop-blur-sm md:hidden">
        <div className="mx-auto flex max-w-5xl gap-2">{children}</div>
      </div>
      {/* Keeps the last content row clear of the bar. */}
      <div className="h-16 md:hidden" aria-hidden />
    </>
  );
}
