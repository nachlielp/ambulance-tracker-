import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useData } from "@/lib/data";
import { heCompare, normalize, type TargetKind } from "@/lib/app";
import { EmptyState, PageHeader, TargetRow } from "@/components/bits";
import { IconSearch } from "@/components/Icons";

const TABS: { kind: TargetKind; label: string }[] = [
  { kind: "ambulance", label: "אמבולנסים" },
  { kind: "als", label: "ALS" },
  { kind: "driver", label: "תיקי כוננים" },
];

export function RecordsPage() {
  const { targets } = useData();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.kind === params.get("tab"))?.kind ?? "ambulance") as TargetKind;
  const [q, setQ] = React.useState("");

  const list = targets
    .filter((t) => t.kind === tab)
    .filter((t) => !q || normalize(`${t.name} ${t.station}`).includes(normalize(q)))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || heCompare(a.name, b.name));

  return (
    <div>
      <PageHeader kicker="ציוד ורשומות" title="רשומות" />

      <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-30 -mx-[18px] mb-4 bg-paper/95 px-[18px] pt-1 pb-3 backdrop-blur-sm md:static md:mx-0 md:bg-transparent md:px-0">
        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg border-[1.5px] border-line bg-white p-1">
          {TABS.map((t) => {
            const count = targets.filter((x) => x.kind === t.kind).length;
            const active = t.kind === tab;
            return (
              <button
                key={t.kind}
                role="tab"
                aria-selected={active}
                onClick={() => setParams(t.kind === "ambulance" ? {} : { tab: t.kind }, { replace: true })}
                className={cn(
                  "flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-bold transition-colors",
                  active ? "bg-tint text-brand" : "text-muted hover:bg-paper-dark hover:text-ink",
                )}
              >
                <span className="truncate">{t.label}</span>
                <span className="num hidden text-[11px] opacity-70 min-[360px]:inline">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="relative mt-2">
          <IconSearch className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-base text-muted" />
          <input
            className="input ps-9"
            type="search"
            placeholder={tab === "driver" ? "חיפוש כונן…" : "חיפוש לפי שם או תחנה…"}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="חיפוש"
          />
        </div>
      </div>

      {list.length ? (
        <div className="card divide-y-[1.5px] divide-line overflow-hidden">
          {list.map((t) => (
            <TargetRow
              key={t.id}
              target={t}
              sub={
                t.kind === "driver"
                  ? t.mine
                    ? "התיק שלך — עריכה מותרת"
                    : "צפייה וייצוא"
                  : t.station || "ללא שיוך"
              }
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title={q ? "לא נמצאו רשומות" : "אין רשומות כאן"}
          body={q ? "נסו חיפוש אחר." : "רשומות שמשויכות להכשרות שלך יופיעו כאן."}
        />
      )}
    </div>
  );
}
