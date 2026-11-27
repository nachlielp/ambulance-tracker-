import * as React from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { cn } from "@/lib/utils";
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
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { EmptyState, PageHeader, SectionTitle, TargetIcon, useDockOffset } from "@/components/bits";
import { IconCheck, IconCopy, IconShare } from "@/components/Icons";

export function ExportPage() {
  const { targets } = useData();
  const logExport = useMutation(api.shortages.logExport);
  const { toast } = useToast();
  useDockOffset(62);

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
            <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg border-[1.5px] border-line bg-white p-1">
              {(
                [
                  ["byRecord", "לפי רשומה"],
                  ["unified", 'סה"כ מאוחד'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  role="radio"
                  aria-checked={mode === value}
                  onClick={() => setMode(value)}
                  className={cn(
                    "h-8 cursor-pointer rounded-md text-[13px] font-bold transition-colors",
                    mode === value ? "bg-tint text-brand" : "text-muted hover:bg-paper-dark hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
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
            <ul className="card divide-y-[1.5px] divide-line overflow-hidden">
              {withShortages.map((t) => {
                const on = !deselected.has(t.id);
                return (
                  <li key={t.id}>
                    <label className="flex min-h-[56px] cursor-pointer items-center gap-3 px-4 py-2 hover:bg-[#fff7f8]">
                      <Checkbox
                        checked={on}
                        onCheckedChange={(v) =>
                          setDeselected((prev) => {
                            const next = new Set(prev);
                            if (v) next.delete(t.id);
                            else next.add(t.id);
                            return next;
                          })
                        }
                      />
                      <TargetIcon kind={t.kind} className="h-8 w-8 text-base" />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{t.name}</span>
                      <span className="num text-xs font-semibold text-muted">{t.shortages.length} פריטים</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <SectionTitle>שורת סיום</SectionTitle>
            <div className="card divide-y-[1.5px] divide-line">
              {(
                [
                  ["date", "תאריך"],
                  ["time", "שעה"],
                  ["count", "מספר רשומות"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex h-12 cursor-pointer items-center justify-between px-4 text-sm font-semibold">
                  {label}
                  <Switch
                    checked={footer[key]}
                    onCheckedChange={(v) => setFooter((f) => ({ ...f, [key]: v }))}
                  />
                </label>
              ))}
            </div>
          </section>
        </div>

        <section className="md:sticky md:top-24 md:self-start">
          <SectionTitle>תצוגה מקדימה</SectionTitle>
          <div className="card overflow-hidden">
            <div className="bg-[#e7f4e0] p-3">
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

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 border-t-[1.5px] border-line bg-paper/95 px-[18px] py-3 backdrop-blur-sm md:hidden">
        <div className="flex gap-2">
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
        </div>
      </div>
      <div className="h-16 md:hidden" aria-hidden />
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
