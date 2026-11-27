import * as React from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { cn } from "@/lib/utils";
import { fmtDay, type Activity } from "@/lib/app";
import { Button } from "@/components/ui/button";
import { ActivityRow, EmptyState, PageHeader } from "@/components/bits";

const FILTERS: { value: Activity["action"] | undefined; label: string }[] = [
  { value: undefined, label: "הכל" },
  { value: "create", label: "הוספות" },
  { value: "update", label: "עדכוני כמות" },
  { value: "complete", label: "השלמו" },
  { value: "delete", label: "מחיקות" },
  { value: "export", label: "ייצוא" },
  { value: "admin", label: "ניהולי" },
];

const PAGE = 100;

export function HistoryPage() {
  const [action, setAction] = React.useState<Activity["action"] | undefined>(undefined);
  const [limit, setLimit] = React.useState(PAGE);
  const rows = useQuery(api.activity.list, { action, limit });
  // Keep the previous page on screen while the next filter loads (no flash).
  const [shown, setShown] = React.useState<Activity[] | undefined>(undefined);
  React.useEffect(() => {
    if (rows) setShown(rows);
  }, [rows]);

  const groups = React.useMemo(() => {
    const out: { day: string; items: Activity[] }[] = [];
    for (const a of shown ?? []) {
      const day = fmtDay(a.at);
      if (out.at(-1)?.day === day) out.at(-1)!.items.push(a);
      else out.push({ day, items: [a] });
    }
    return out;
  }, [shown]);

  return (
    <div>
      <PageHeader kicker="מי עשה מה ומתי" title="היסטוריה" />

      <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-30 -mx-[18px] mb-4 bg-paper/95 py-2 backdrop-blur-sm md:static md:mx-0 md:bg-transparent">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-[18px] md:flex-wrap md:px-0">
          {FILTERS.map((f) => {
            const active = f.value === action;
            return (
              <button
                key={f.label}
                onClick={() => {
                  setAction(f.value);
                  setLimit(PAGE);
                }}
                aria-pressed={active}
                className={cn(
                  "h-[34px] shrink-0 cursor-pointer rounded-md border-[1.5px] px-3 text-[13px] font-bold transition-colors",
                  active ? "border-brand bg-tint text-brand" : "border-line bg-white text-muted hover:text-ink",
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {shown === undefined ? (
        <div className="card h-64 animate-pulse" />
      ) : groups.length ? (
        <div className={cn("space-y-5 transition-opacity", rows === undefined && "opacity-60")}>
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="kicker mb-2 text-muted">{g.day}</h2>
              <ul className="card divide-y-[1.5px] divide-line">
                {g.items.map((a) => (
                  <ActivityRow key={a._id} a={a} />
                ))}
              </ul>
            </section>
          ))}
          {shown.length >= limit && limit < 300 && (
            <div className="flex justify-center">
              <Button onClick={() => setLimit((l) => Math.min(300, l + PAGE))}>טעינת עוד</Button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState title="אין פעילות להצגה" body="נסו מסנן אחר." />
      )}
    </div>
  );
}
