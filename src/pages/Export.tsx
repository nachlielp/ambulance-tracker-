import * as React from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useData } from "@/lib/data";
import {
  buildExportText,
  byCountThenName,
  copyText,
  type ExportFooter,
  type ExportMode,
} from "@/lib/app";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast";
import { CountBadge, EmptyState, PageHeader, SectionTitle, TargetIcon } from "@/components/bits";
import { DockBar, ListCard, ListRow, Segmented, SwitchRow } from "@/components/kit";
import { IconCheck, IconCopy, IconShare } from "@/components/Icons";

export function ExportPage() {
  const { targets } = useData();
  const logExport = useMutation(api.shortages.logExport);
  const { toast } = useToast();

  const withShortages = React.useMemo(
    () => targets.filter((t) => t.shortages.length).sort(byCountThenName),
    [targets],
  );
  // Everything with shortages starts selected; new ones join as they appear.
  const [deselected, setDeselected] = React.useState<Set<string>>(new Set());
  const [mode, setMode] = React.useState<ExportMode>("byRecord");
  const [footer, setFooter] = React.useState<ExportFooter>({ date: true, time: true, count: false });

  const chosen = withShortages.filter((t) => !deselected.has(t.id));
  const text = chosen.length ? buildExportText(chosen, mode, footer) : "";
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const log = () =>
    void logExport({ record_names: chosen.map((t) => t.name), mode }).catch(() => {});

  const copy = async () => {
    if (!(await copyText(text))) return toast("לא הצלחנו להעתיק — סמנו את הטקסט ידנית", "danger");
    toast("ההודעה הועתקה — אפשר להדביק בקבוצה", "success");
    log();
  };
  const share = async () => {
    try {
      await navigator.share({ text });
      log();
    } catch (err) {
      if ((err as DOMException)?.name !== "AbortError") await copy();
    }
  };

  if (!withShortages.length) {
    return (
      <div>
        <PageHeader kicker="ייצוא להודעה" title="הודעת חוסרים" />
        <EmptyState icon={<IconCheck />} title="אין חוסרים פעילים" body="כל הרשומות מלאות — אין מה לשלוח לקבוצה." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader kicker="ייצוא להודעה" title="הודעת חוסרים לקבוצה" />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <section>
            <SectionTitle>פורמט</SectionTitle>
            <Segmented
              kind="radio"
              value={mode}
              onChange={setMode}
              options={[
                { value: "byRecord", label: "לפי רשומה" },
                { value: "unified", label: 'סה"כ מאוחד' },
              ]}
            />
          </section>

          <section>
            <SectionTitle
              action={
                <div className="flex gap-1">
                  <button className="btn-ghost h-8 text-brand" onClick={() => setDeselected(new Set())}>
                    בחר הכל
                  </button>
                  <button
                    className="btn-ghost h-8"
                    onClick={() => setDeselected(new Set(withShortages.map((t) => t.id)))}
                  >
                    נקה הכל
                  </button>
                </div>
              }
            >
              רשומות · <span className="num">{chosen.length}</span>/<span className="num">{withShortages.length}</span>
            </SectionTitle>
            <ListCard>
              {withShortages.map((t) => (
                <ListRow
                  key={t.id}
                  label
                  compact
                  leading={
                    <>
                      <Checkbox
                        checked={!deselected.has(t.id)}
                        onCheckedChange={(v) =>
                          setDeselected((prev) => {
                            const next = new Set(prev);
                            if (v) next.delete(t.id);
                            else next.add(t.id);
                            return next;
                          })
                        }
                      />
                      <TargetIcon kind={t.kind} />
                    </>
                  }
                  title={t.name}
                  meta={t.station || "ללא שיוך"}
                  trailing={<CountBadge count={t.shortages.length} />}
                />
              ))}
            </ListCard>
          </section>

          <section>
            <SectionTitle>שורת סיום</SectionTitle>
            <ListCard>
              {(
                [
                  ["date", "תאריך"],
                  ["time", "שעה"],
                  ["count", "מספר רשומות"],
                ] as const
              ).map(([key, label]) => (
                <SwitchRow
                  key={key}
                  title={label}
                  checked={footer[key]}
                  onCheckedChange={(v) => setFooter((f) => ({ ...f, [key]: v }))}
                />
              ))}
            </ListCard>
          </section>
        </div>

        <section className="md:sticky md:top-24 md:self-start">
          <SectionTitle>תצוגה מקדימה</SectionTitle>
          <div className="card overflow-hidden">
            <div className="bg-success-tint p-3">
              <div
                dir="rtl"
                className="ms-auto max-w-[92%] rounded-lg rounded-se-none bg-white px-3 py-2 text-[14px] leading-relaxed whitespace-pre-wrap shadow-[0_1px_0_rgba(0,0,0,0.08)]"
              >
                {text ? <WhatsAppText text={text} /> : <span className="text-muted">בחרו לפחות רשומה אחת</span>}
              </div>
            </div>
            <div className="hidden gap-2 border-t-[1.5px] border-line p-3 md:flex">
              <Button className="flex-1" onClick={copy} disabled={!text}>
                <IconCopy className="text-base" />
                העתקה
              </Button>
              {canShare && (
                <Button variant="primary" className="flex-1" onClick={share} disabled={!text}>
                  <IconShare className="text-base" />
                  שיתוף
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>

      <DockBar>
        <Button className="flex-1" variant={canShare ? "secondary" : "primary"} onClick={copy} disabled={!text}>
          <IconCopy className="text-base" />
          העתקה
        </Button>
        {canShare && (
          <Button variant="primary" className="flex-1" onClick={share} disabled={!text}>
            <IconShare className="text-base" />
            שיתוף בוואטסאפ
          </Button>
        )}
      </DockBar>
    </div>
  );
}

/** Renders WhatsApp's *bold* markup the way the group will see it. */
function WhatsAppText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
        part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
          <b key={i}>{part.slice(1, -1)}</b>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}
