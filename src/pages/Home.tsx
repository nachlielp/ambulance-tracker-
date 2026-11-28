import { Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useData } from "@/lib/data";
import { byCountThenName, fmtDate, fmtWeekday, greeting } from "@/lib/app";
import { Button } from "@/components/ui/button";
import { ActivityRow, EmptyState, SectionTitle, TagChip, TargetRow } from "@/components/bits";
import { IconAmbulance, IconBag, IconCheck, IconPulse, IconShare } from "@/components/Icons";

export function HomePage() {
  const { me, targets, tags, records, drivers, shortages } = useData();
  const recent = useQuery(api.activity.list, { limit: 5 });
  const now = Date.now();

  const myRecords = targets.filter((t) => t.kind !== "driver").sort(byCountThenName);
  const myKit = targets.find((t) => t.mine);
  const scope = [...myRecords, ...(myKit ? [myKit] : [])];
  const scopeCount = scope.reduce((n, t) => n + t.shortages.length, 0);
  const scopeTargets = scope.filter((t) => t.shortages.length).length;
  const myTags = tags.filter((t) => me.tag_ids.includes(t._id));
  const firstName = me.name.split(" ")[0];

  const stats = [
    { label: "אמבולנסים", value: records.filter((r) => r.kind === "ambulance").length, to: "/records?tab=ambulance", icon: IconAmbulance },
    { label: "רשומות ALS", value: records.filter((r) => r.kind === "als").length, to: "/records?tab=als", icon: IconPulse },
    { label: "תיקי כוננים", value: drivers.length, to: "/records?tab=driver", icon: IconBag },
    { label: "חוסרים פעילים", value: shortages.length, to: "/export", icon: IconShare },
  ];

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="kicker mb-1 text-brand">
            {fmtWeekday(now)} · <span className="num">{fmtDate(now)}</span>
          </p>
          <h1 className="text-[26px] md:text-3xl">
            {greeting(now)}, {firstName}
          </h1>
        </div>
        <div className="min-w-0 md:text-end">
          <p className="kicker mb-1.5 text-muted">ההכשרות שלי</p>
          {myTags.length ? (
            <div className="flex flex-wrap gap-1.5 md:justify-end">
              {myTags.map((t) => (
                <TagChip key={t._id} tag={t} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">עדיין לא הוגדרו הכשרות.</p>
          )}
        </div>
      </header>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
          <div className="min-w-0 flex-1">
            <p className="kicker text-muted">חוסרים פעילים בהרשאה שלך</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="num text-5xl font-extrabold tracking-tight text-brand">{scopeCount}</span>
              <span className="text-sm font-semibold text-muted">
                {scopeCount === 0 ? "הכל מלא" : `פריטים ב-${scopeTargets} רשומות`}
              </span>
            </p>
          </div>
          <Button asChild variant="primary" className="w-full sm:w-auto">
            <Link to="/export">
              <IconShare className="text-base" />
              ייצוא להודעה
            </Link>
          </Button>
        </div>
        {/* 1.5px gaps over a line-colored backing draw the inner grid lines. */}
        <div className="grid grid-cols-2 gap-[1.5px] border-t-[1.5px] border-line bg-line sm:grid-cols-4">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="flex items-center gap-3 bg-white px-4 py-3 transition-colors hover:bg-[#fff7f8]"
            >
              <s.icon className="shrink-0 text-xl text-muted" />
              <div className="min-w-0">
                <p className="num text-xl font-extrabold leading-tight">{s.value}</p>
                <p className="truncate text-xs text-muted">{s.label}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
        <section>
          <SectionTitle
            action={
              <Link to="/records" className="btn-ghost h-8 text-brand">
                כל הרשומות
              </Link>
            }
          >
            הרשומות שלי
          </SectionTitle>
          {myRecords.length ? (
            <div className="card divide-y-[1.5px] divide-line overflow-hidden">
              {myRecords.slice(0, 6).map((t) => (
                <TargetRow key={t.id} target={t} />
              ))}
            </div>
          ) : (
            <EmptyState title="אין רשומות משויכות" body="מנהל הצוות משייך רשומות לפי ההכשרות שלך." />
          )}
        </section>

        <div className="space-y-7">
          {myKit && (
            <section>
              <SectionTitle>תיק הכונן שלי</SectionTitle>
              <div className="card overflow-hidden">
                <TargetRow target={myKit} sub="ציוד אישי לכונן · קטלוג BLS" />
              </div>
            </section>
          )}

          <section>
            <SectionTitle
              action={
                <Link to="/history" className="btn-ghost h-8 text-brand">
                  כל ההיסטוריה
                </Link>
              }
            >
              פעילות אחרונה
            </SectionTitle>
            {recent === undefined ? (
              <div className="card h-40 animate-pulse" />
            ) : recent.length ? (
              <ul className="card divide-y-[1.5px] divide-line">
                {recent.map((a) => (
                  <ActivityRow key={a._id} a={a} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={<IconCheck />} title="אין עדיין פעילות" />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
