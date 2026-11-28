import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useData } from "@/lib/data";
import { heCompare, normalize, type TargetKind } from "@/lib/app";
import { EmptyState, PageHeader, TargetRow } from "@/components/bits";
import { ListCard, SearchField, Segmented, StickyBar } from "@/components/kit";

const TABS: { value: TargetKind; label: string }[] = [
  { value: "ambulance", label: "אמבולנסים" },
  { value: "als", label: "ALS" },
  { value: "driver", label: "תיקי כוננים" },
];

export function RecordsPage() {
  const { targets } = useData();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get("tab"))?.value ?? "ambulance";
  const [q, setQ] = React.useState("");

  const list = targets
    .filter((t) => t.kind === tab)
    .filter((t) => !q || normalize(`${t.name} ${t.station}`).includes(normalize(q)))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || heCompare(a.name, b.name));

  return (
    <div>
      <PageHeader kicker="ציוד ורשומות" title="רשומות" />

      <StickyBar>
        <Segmented
          value={tab}
          onChange={(k) => setParams(k === "ambulance" ? {} : { tab: k }, { replace: true })}
          options={TABS.map((t) => ({ ...t, count: targets.filter((x) => x.kind === t.value).length }))}
        />
        <SearchField
          className="mt-2"
          value={q}
          onChange={setQ}
          placeholder={tab === "driver" ? "חיפוש כונן…" : "חיפוש לפי שם או תחנה…"}
        />
      </StickyBar>

      {list.length ? (
        <ListCard>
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
        </ListCard>
      ) : (
        <EmptyState
          title={q ? "לא נמצאו רשומות" : "אין רשומות כאן"}
          body={q ? "נסו חיפוש אחר." : "רשומות שמשויכות להכשרות שלך יופיעו כאן."}
        />
      )}
    </div>
  );
}
