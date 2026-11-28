import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { useData } from "@/lib/data";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { useKeepaliveMutation } from "@/lib/keepaliveMutation";
import {
  KIND_LABEL,
  buildExportText,
  copyText,
  errorMessage,
  fmtWhen,
  isShortageGone,
  normalize,
  type CatalogItem,
  type Shortage,
  type Target,
} from "@/lib/app";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { Sheet } from "@/components/Sheet";
import { EmptyState, PageHeader, SectionTitle, Stepper } from "@/components/bits";
import { DockBar, ListCard, ListRow, RowAction, SearchField } from "@/components/kit";
import { Callout } from "@/components/ui/callout";
import { IconCheck, IconCopy, IconPlus, IconTrash } from "@/components/Icons";

/**
 * A mouse or trackpad. Autofocusing a field on a touch screen pops up the
 * keyboard, so it's keyed to the pointer, not the width: an iPad gets the
 * desktop rows but no autofocus.
 */
const hasFinePointer = () => window.matchMedia?.("(pointer: fine)").matches ?? false;

/** Complete / delete with an Undo toast instead of a confirm dialog. */
function useShortageActions() {
  const complete = useMutation(api.shortages.complete);
  const undoComplete = useMutation(api.shortages.undoComplete);
  const remove = useMutation(api.shortages.remove);
  const undoRemove = useMutation(api.shortages.undoRemove);
  const { toast } = useToast();
  const fail = (err: unknown) => toast(errorMessage(err), "danger");

  return {
    complete: async (s: Shortage) => {
      try {
        const activity_id = await complete({ id: s._id });
        toast("סומן כהושלם — תודה על העזרה!", "success", {
          action: {
            label: "ביטול",
            onClick: () => undoComplete({ id: s._id, activity_id }).catch(fail),
          },
        });
      } catch (err) {
        fail(err);
      }
    },
    remove: async (s: Shortage) => {
      try {
        const removed = await remove({ id: s._id });
        toast("החוסר הוסר מהרשימה", "default", {
          action: { label: "ביטול", onClick: () => undoRemove(removed).catch(fail) },
        });
      } catch (err) {
        fail(err);
      }
    },
  };
}

export function TargetPage() {
  const { id = "" } = useParams();
  const { targetById, catalog } = useData();
  const t = targetById.get(id);
  const logExport = useMutation(api.shortages.logExport);
  const actions = useShortageActions();
  const { toast } = useToast();
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<Id<"shortages"> | null>(null);

  if (!t) {
    return (
      <div>
        <PageHeader back="/records" title="הרשומה לא נמצאה" />
        <EmptyState title="אין גישה לרשומה הזו" body="ייתכן שהיא נמחקה או שאינה משויכת להכשרות שלך." />
      </div>
    );
  }

  const editingShortage = t.shortages.find((s) => s._id === editing) ?? null;
  const items = catalog.filter((c) => c.category === t.category);
  const shortages = [...t.shortages].sort((a, b) => a.item_name.localeCompare(b.item_name, "he"));

  const exportThis = async () => {
    if (!t.shortages.length) return toast("אין חוסרים לייצוא ברשומה הזו");
    const ok = await copyText(buildExportText([t], "byRecord", { date: true, time: true, count: false }));
    if (!ok) return toast("לא הצלחנו להעתיק — נסו מעמוד הייצוא", "danger");
    toast("ההודעה הועתקה — אפשר להדביק בקבוצה", "success");
    void logExport({ record_names: [t.name], mode: "byRecord" }).catch(() => {});
  };

  const kicker =
    t.kind === "driver"
      ? "ציוד אישי לכונן · קטלוג BLS"
      : `${KIND_LABEL[t.kind]} · ${t.station || "ללא שיוך"}`;

  return (
    <div>
      <PageHeader
        back={`/records${t.kind === "ambulance" ? "" : `?tab=${t.kind}`}`}
        kicker={kicker}
        title={<span className="break-words">{t.name}</span>}
        actions={
          <div className="hidden gap-2 md:flex">
            <Button onClick={exportThis} disabled={!t.shortages.length}>
              <IconCopy className="text-base" />
              העתקת הודעה
            </Button>
            {t.canEdit && (
              <Button variant="primary" onClick={() => setAdding(true)}>
                <IconPlus className="text-base" />
                הוספת חוסר
              </Button>
            )}
          </div>
        }
      >
        {t.kind === "driver" && (
          <div className="mt-3">
            {t.canEdit ? (
              <Badge variant="success">התיק שלך — עריכה מותרת</Badge>
            ) : (
              <Badge variant="neutral">צפייה וייצוא בלבד — העריכה שמורה לבעל התיק</Badge>
            )}
          </div>
        )}
      </PageHeader>

      <section>
        <SectionTitle>
          חוסרים פעילים · <span className="num">{t.shortages.length}</span>
        </SectionTitle>
        {shortages.length ? (
          <ListCard>
            {shortages.map((s) => (
              <ShortageRow
                key={s._id}
                s={s}
                canEdit={t.canEdit}
                onEdit={() => setEditing(s._id)}
                onComplete={() => actions.complete(s)}
                onRemove={() => actions.remove(s)}
              />
            ))}
          </ListCard>
        ) : (
          <EmptyState
            icon={<IconCheck />}
            title={t.kind === "driver" ? "התיק מלא" : "אין חוסרים פעילים"}
            body={
              t.canEdit
                ? "הציוד מלא. חסר משהו? הוסיפו אותו לרשימה."
                : "הציוד מלא — אין מה להשלים כרגע."
            }
          />
        )}
      </section>

      <RecentCompleted target={t} />

      <DockBar>
        <Button onClick={exportThis} disabled={!t.shortages.length} className={t.canEdit ? "" : "flex-1"}>
          <IconCopy className="text-base" />
          העתקה
        </Button>
        {t.canEdit && (
          <Button variant="primary" className="flex-1" onClick={() => setAdding(true)}>
            <IconPlus className="text-base" />
            הוספת חוסר
          </Button>
        )}
      </DockBar>

      {t.canEdit && <AddShortageSheet open={adding} onOpenChange={setAdding} target={t} items={items} />}
      <EditShortageSheet
        shortage={editingShortage}
        onClose={() => setEditing(null)}
        onComplete={(s) => {
          setEditing(null);
          void actions.complete(s);
        }}
        onRemove={(s) => {
          setEditing(null);
          void actions.remove(s);
        }}
      />
    </div>
  );
}

/** Delay between the last −/+ click or keystroke and the quantity save. */
const QUANTITY_SAVE_DELAY = 1000;

/**
 * A row's unsaved quantity. Each change restarts a 1s timer; when it fires,
 * one "set" save goes out with the final value (one History entry). Only user
 * input calls `change`: data arriving never schedules a save. While nothing is
 * pending or in flight, `value` is the live saved quantity, so a teammate's
 * change shows. A pending value is saved at once when the row unmounts, or
 * over HTTP when the tab is closed or reloaded (`beforeunload` / `pagehide`).
 * If a teammate deleted the shortage meanwhile, it is dropped without an error.
 */
function usePendingQuantity(s: Shortage) {
  const setQuantity = useMutation(api.shortages.setQuantity);
  const keepalive = useKeepaliveMutation(api.shortages.setQuantity);
  const { toast } = useToast();
  const [local, setLocal] = React.useState<number | null>(null);
  const unsent = React.useRef<number | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = React.useRef(0);
  const mounted = React.useRef(false);
  const latest = React.useRef({ id: s._id, saved: s.quantity, setQuantity, keepaliveSave: keepalive.send, toast });
  React.useLayoutEffect(() => {
    latest.current = { id: s._id, saved: s.quantity, setQuantity, keepaliveSave: keepalive.send, toast };
  });

  /** Takes the pending value off the timer: the value to save, or null if there's nothing new. */
  const take = React.useCallback(() => {
    clearTimeout(timer.current);
    const value = unsent.current;
    unsent.current = null;
    // Back where it started, as far as this client knows: the server would no-op too.
    return value !== null && value !== latest.current.saved ? value : null;
  }, []);

  const flush = React.useCallback(async () => {
    const value = take();
    if (value !== null) {
      const { id, setQuantity, toast } = latest.current;
      inFlight.current++;
      try {
        await setQuantity({ id, quantity: value, mode: "set" });
      } catch (err) {
        if (!isShortageGone(err)) toast(errorMessage(err), "danger");
      } finally {
        inFlight.current--;
      }
    }
    // Show the live (saved) quantity again, unless more is on its way.
    if (mounted.current && unsent.current === null && !inFlight.current) setLocal(null);
  }, [take]);

  /** Tab closing or reloading: React never unmounts, so the pending value goes out over HTTP. */
  const sendOnUnload = React.useCallback(() => {
    const value = take();
    if (value !== null) latest.current.keepaliveSave({ id: latest.current.id, quantity: value, mode: "set" });
  }, [take]);

  React.useEffect(() => {
    mounted.current = true;
    window.addEventListener("pagehide", sendOnUnload);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", sendOnUnload);
      void flush();
    };
  }, [sendOnUnload, flush]);

  // Also on beforeunload, while a change is pending: Chromium drops a keepalive
  // request sent from pagehide on reload, while Safari may skip beforeunload
  // (whichever fires first sends it). Only while pending, because a
  // beforeunload listener can keep the page out of Firefox's back/forward cache.
  const pending = local !== null;
  React.useEffect(() => {
    if (!pending) return;
    window.addEventListener("beforeunload", sendOnUnload);
    return () => window.removeEventListener("beforeunload", sendOnUnload);
  }, [pending, sendOnUnload]);

  const change = (n: number) => {
    setLocal(n);
    unsent.current = n;
    keepalive.prepare();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), QUANTITY_SAVE_DELAY);
  };

  return { value: local ?? s.quantity, change, flush };
}

function ShortageRow({
  s,
  canEdit,
  onEdit,
  onComplete,
  onRemove,
}: {
  s: Shortage;
  canEdit: boolean;
  onEdit: () => void;
  onComplete: () => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const desktop = useIsDesktop();
  const quantity = usePendingQuantity(s);
  const [busy, setBusy] = React.useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      // A quantity still waiting for its pause is saved first.
      await quantity.flush();
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const row = {
    leading: (
      <span className="num flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-line bg-paper px-2 text-lg font-extrabold">
        {s.quantity}
      </span>
    ),
    title: s.item_name,
    meta: (
      <>
        {s.note && <span className="font-semibold text-warn">{s.note} · </span>}
        {s.created_by_name} · {fmtWhen(s.opened_at ?? s._creationTime)}
      </>
    ),
  };
  if (!canEdit) return <ListRow {...row} />;
  const doneLabel = `סימון ${s.item_name} כהושלם`;
  return (
    <ListRow
      {...row}
      // On desktop the stepper shows the quantity; no box beside it.
      leading={desktop ? undefined : row.leading}
      onClick={onEdit}
      ariaLabel={`עריכת ${s.item_name}`}
      desktopActions={
        <>
          <Stepper
            size="row"
            itemName={s.item_name}
            value={quantity.value}
            onChange={quantity.change}
            disabled={busy}
          />
          <RowAction label={doneLabel} tone="success" disabled={busy} onClick={() => run(onComplete)}>
            <IconCheck />
          </RowAction>
          <RowAction label={`מחיקת ${s.item_name}`} tone="danger" disabled={busy} onClick={() => run(onRemove)}>
            <IconTrash />
          </RowAction>
        </>
      }
      action={
        desktop ? undefined : (
          <Button
            variant="secondary"
            className="w-[42px] px-0 text-success"
            aria-label={doneLabel}
            title="סימון כהושלם"
            disabled={busy}
            onClick={() => run(onComplete)}
          >
            <IconCheck className="text-lg" />
          </Button>
        )
      }
    />
  );
}

function EditShortageSheet({
  shortage,
  onClose,
  onComplete,
  onRemove,
}: {
  shortage: Shortage | null;
  onClose: () => void;
  onComplete: (s: Shortage) => void;
  onRemove: (s: Shortage) => void;
}) {
  const setQuantity = useMutation(api.shortages.setQuantity);
  const { toast } = useToast();
  const [qty, setQty] = React.useState(1);
  const [busy, setBusy] = React.useState(false);
  // Keep the last shortage around so the sheet's closing animation has content.
  const [shown, setShown] = React.useState<Shortage | null>(shortage);
  React.useEffect(() => {
    if (shortage) {
      setShown(shortage);
      setQty(shortage.quantity);
    }
  }, [shortage?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = shortage ?? shown;
  if (!s) return null;

  return (
    <Sheet
      open={!!shortage}
      onOpenChange={(o) => !o && onClose()}
      title={s.item_name}
      description={s.record_name}
      onOpenAutoFocus={(e) => e.preventDefault()}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            className="col-span-2"
            disabled={busy || qty === s.quantity}
            onClick={async () => {
              setBusy(true);
              try {
                await setQuantity({ id: s._id, quantity: qty, mode: "set" });
                toast("הכמות עודכנה — תודה!", "success");
                onClose();
              } catch (err) {
                toast(errorMessage(err), "danger");
              } finally {
                setBusy(false);
              }
            }}
          >
            שמירת כמות
          </Button>
          <Button variant="success" onClick={() => onComplete(s)}>
            <IconCheck className="text-base" />
            הושלם
          </Button>
          <Button variant="ghost-danger" onClick={() => onRemove(s)}>
            <IconTrash className="text-base" />
            מחיקה
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2 py-3">
        <Label>כמות חסרה</Label>
        <Stepper value={qty} onChange={setQty} />
      </div>
      <dl className="mt-2 space-y-1.5 rounded-lg bg-paper px-3 py-2.5 text-[13px]">
        {s.note && (
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted">הערה:</dt>
            <dd className="font-semibold">{s.note}</dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">נפתח:</dt>
          <dd>
            {s.created_by_name} · {fmtWhen(s.opened_at ?? s._creationTime)}
          </dd>
        </div>
        {s.updated_by_name && (
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted">עודכן:</dt>
            <dd>{s.updated_by_name}</dd>
          </div>
        )}
      </dl>
    </Sheet>
  );
}

function AddShortageSheet({
  open,
  onOpenChange,
  target,
  items,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  target: Target;
  items: CatalogItem[];
}) {
  const add = useMutation(api.shortages.add);
  const setQuantity = useMutation(api.shortages.setQuantity);
  const { toast } = useToast();
  const [q, setQ] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [qty, setQty] = React.useState(1);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const activeByItem = new Map(target.shortages.map((s) => [s.item_id as string, s]));
  const selected = items.find((i) => i._id === selectedId) ?? null;
  const existing = selected ? activeByItem.get(selected._id) : undefined;
  const filtered = items.filter((i) => !q || normalize(`${i.name} ${i.note}`).includes(normalize(q)));

  const reset = () => {
    setSelectedId(null);
    setQty(1);
    setNote("");
    setQ("");
  };

  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await fn();
      toast(message, "success");
      reset();
      if (hasFinePointer()) searchRef.current?.focus();
    } catch (err) {
      toast(errorMessage(err), "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
      title="הוספת חוסר"
      description={`${target.name} · קטלוג ${target.category.toUpperCase()}`}
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        if (hasFinePointer()) searchRef.current?.focus();
      }}
      className="md:h-[680px]"
      bodyClassName="pb-3"
      footer={
        selected ? (
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="min-w-0 text-[15px] leading-snug font-extrabold">{selected.name}</p>
              <Stepper value={qty} onChange={setQty} />
            </div>
            {existing ? (
              <>
                <Callout variant="warn" className="mb-3 px-3 py-2 text-[13px]">
                  הפריט כבר מופיע ברשימת החוסרים עם כמות <b className="num">{existing.quantity}</b>. מה לעשות?
                </Callout>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="primary"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => setQuantity({ id: existing._id, quantity: qty, mode: "add" }),
                        "הכמות עודכנה — תודה!",
                      )
                    }
                  >
                    הוספה לקיים <span className="num">+{qty}</span>
                  </Button>
                  <Button
                    disabled={busy || qty === existing.quantity}
                    onClick={() =>
                      run(
                        () => setQuantity({ id: existing._id, quantity: qty, mode: "set" }),
                        "הכמות עודכנה — תודה!",
                      )
                    }
                  >
                    עדכן לכמות <span className="num">{qty}</span>
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="הערה (תוקף / אצווה / דחוף) — לא חובה"
                  maxLength={200}
                  aria-label="הערה"
                />
                <Button
                  variant="primary"
                  className="mt-3 w-full"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        add({
                          record_kind: target.kind,
                          record_id: target.id,
                          item_id: selected._id,
                          quantity: qty,
                          note,
                        }),
                      "החוסר נוסף — תודה על העדכון!",
                    )
                  }
                >
                  <IconPlus className="text-base" />
                  הוספה לרשימת החוסרים
                </Button>
              </>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="sticky top-0 z-10 -mx-[18px] bg-white px-[18px] pb-2 md:-mx-5 md:px-5">
        <SearchField ref={searchRef} value={q} onChange={setQ} placeholder="חיפוש פריט בקטלוג…" label="חיפוש פריט" />
      </div>
      {filtered.length ? (
        <ul className="space-y-1.5">
          {filtered.map((i) => {
            const active = activeByItem.get(i._id);
            const isSel = i._id === selectedId;
            return (
              <li key={i._id}>
                <button
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => {
                    setSelectedId(isSel ? null : i._id);
                    setQty(1);
                    setNote("");
                  }}
                  className={cn(
                    "flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-md border-[1.5px] px-3 py-2 text-start transition-colors",
                    isSel ? "border-brand bg-tint" : "border-line bg-white hover:bg-hover",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[14px] font-bold", isSel && "text-brand")}>{i.name}</span>
                    {(i.unit || i.note) && (
                      <span className="block truncate text-xs text-muted">
                        {[i.unit, i.note].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                  {active && (
                    <Badge variant="neutral" className="shrink-0">
                      ברשימה · <span className="num">{active.quantity}</span>
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState bare title="לא נמצא פריט בשם הזה" body="מנהל יכול להוסיף אותו לקטלוג." />
      )}
    </Sheet>
  );
}

function RecentCompleted({ target }: { target: Target }) {
  const rows = useQuery(api.shortages.recentCompleted, {
    record_kind: target.kind,
    record_id: target.id,
  });
  if (!rows?.length) return null;
  return (
    <section className="mt-7">
      <SectionTitle
        action={
          <Link to="/history" className="btn-ghost h-8 text-brand">
            כל ההיסטוריה
          </Link>
        }
      >
        הושלמו לאחרונה
      </SectionTitle>
      <ListCard>
        {rows.map((r) => (
          <ListRow
            key={r._id}
            marker={<IconCheck className="text-base text-success" />}
            title={
              <>
                {r.item_name}{" "}
                <span className="font-normal text-muted">
                  · כמות <span className="num">{r.quantity}</span>
                </span>
              </>
            }
            meta={`${r.completed_by_name}${r.completed_at ? ` · ${fmtWhen(r.completed_at)}` : ""}`}
          />
        ))}
      </ListCard>
    </section>
  );
}
