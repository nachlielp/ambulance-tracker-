import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { useData } from "@/lib/data";
import { KIND_LABEL, errorMessage, heCompare, normalize, type CatalogItem, type Snapshot, type Tag } from "@/lib/app";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { Sheet } from "@/components/Sheet";
import { ListCard, ListRow, RowAction, SearchField, Segmented, SwitchRow } from "@/components/kit";
import {
  CountBadge,
  EmptyState,
  PageHeader,
  SectionTitle,
  TAG_COLORS,
  TAG_SWATCH,
  TagChip,
  TagChips,
  TagPicker,
  TargetIcon,
  type TagColor,
} from "@/components/bits";
import { IconPencil, IconPlus, IconTrash } from "@/components/Icons";

type Section = "members" | "tags" | "catalog" | "records";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "members", label: "משתמשים" },
  { value: "tags", label: "הכשרות" },
  { value: "catalog", label: "קטלוג" },
  { value: "records", label: "רשומות" },
];

export function AdminPage() {
  // The section lives in the URL (?section=tags) so a reload or a link lands on it.
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.find((s) => s.value === params.get("section"))?.value ?? "members";
  return (
    <div>
      <PageHeader kicker="למנהלי הצוות" title="ניהול" />
      <Segmented
        value={section}
        onChange={(s) => setParams(s === "members" ? {} : { section: s }, { replace: true })}
        options={SECTIONS}
        className="mb-5"
      />
      {section === "members" && <MembersSection />}
      {section === "tags" && <TagsSection />}
      {section === "catalog" && <CatalogSection />}
      {section === "records" && <RecordsSection />}
    </div>
  );
}

// ---- Shared bits -----------------------------------------------------------

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <Label htmlFor={htmlFor} className="mb-1.5 block">
        {label}
      </Label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function SectionBar({ count, noun, onAdd, addLabel }: { count: number; noun: string; onAdd: () => void; addLabel: string }) {
  return (
    <SectionTitle
      action={
        <Button variant="primary" onClick={onAdd}>
          <IconPlus className="text-base" />
          {addLabel}
        </Button>
      }
    >
      {noun} · <span className="num">{count}</span>
    </SectionTitle>
  );
}

/**
 * How each admin type is deleted, and what else goes with it. The warning
 * shows in the confirm, from the row or the form.
 */
const DELETE = {
  member: { mutation: api.admin.deleteMember, warning: "גם תיק הכונן שלו והחוסרים הפעילים בו יימחקו." },
  tag: { mutation: api.admin.deleteTag, warning: "ההכשרה תוסר מכל המשתמשים והרשומות." },
  catalog: { mutation: api.admin.deleteCatalogItem, warning: "חוסרים קיימים של הפריט יישארו ברשימות עם שמו." },
  record: { mutation: api.admin.deleteRecord, warning: "גם החוסרים הפעילים ברשומה יימחקו." },
} as const;
type Kind = keyof typeof DELETE;
type DeleteId<K extends Kind> = FunctionArgs<(typeof DELETE)[K]["mutation"]>["id"];

/**
 * Save / confirm-then-delete plumbing with result toasts for one admin type.
 * The one copy used by its section's desktop row buttons and by its form sheet.
 */
function useAdminActions<K extends Kind>(kind: K) {
  const { toast } = useToast();
  const confirm = useConfirm();
  // TypeScript can't narrow the mutation's args through the generic `kind`.
  const del = useMutation(DELETE[kind].mutation) as (args: { id: DeleteId<K> }) => Promise<null>;
  const [busy, setBusy] = React.useState(false);
  const run = async (fn: () => Promise<unknown>, done: string, close?: () => void) => {
    setBusy(true);
    try {
      await fn();
      toast(done, "success");
      close?.();
    } catch (err) {
      toast(errorMessage(err), "danger");
    } finally {
      setBusy(false);
    }
  };
  /** Asks with the type's warning, then deletes `item`. */
  const remove = async (item: { _id: DeleteId<K>; name: string }, close?: () => void) => {
    const ok = await confirm({
      title: `למחוק את ${item.name}?`,
      description: DELETE[kind].warning,
      confirmText: "מחיקה",
      cancelText: "ביטול",
      variant: "danger",
    });
    if (ok) await run(() => del({ id: item._id }), "נמחק", close);
  };
  return { busy, run, remove };
}

/** Desktop row buttons for an admin list: ✏️ opens the item's form, 🗑 deletes it. */
function AdminRowActions({
  name,
  busy,
  onEdit,
  onDelete,
}: {
  name: string;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <RowAction label={`עריכת ${name}`} onClick={onEdit}>
        <IconPencil />
      </RowAction>
      <RowAction label={`מחיקת ${name}`} onClick={onDelete} disabled={busy} tone="danger">
        <IconTrash />
      </RowAction>
    </>
  );
}

function FormFooter({
  busy,
  onDelete,
  saveLabel = "שמירה",
}: {
  busy: boolean;
  onDelete?: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {onDelete && (
        <Button type="button" variant="ghost-danger" onClick={onDelete} disabled={busy}>
          <IconTrash className="text-base" />
          מחיקה
        </Button>
      )}
      <Button type="submit" form="admin-form" variant="primary" className="min-w-[140px] flex-1 sm:flex-none" disabled={busy}>
        {saveLabel}
      </Button>
    </div>
  );
}

// ---- Members ---------------------------------------------------------------

type Member = Snapshot["members"][number];

function MembersSection() {
  const { members, tags } = useData();
  const [editing, setEditing] = React.useState<Member | "new" | null>(null);
  const [q, setQ] = React.useState("");
  const { busy, remove } = useAdminActions("member");
  const list = members.filter((m) => !q || normalize(`${m.name} ${m.email}`).includes(normalize(q)));
  const tagById = new Map(tags.map((t) => [t._id as string, t]));

  return (
    <section>
      <SectionBar count={members.length} noun="משתמשים" addLabel="משתמש חדש" onAdd={() => setEditing("new")} />
      <SearchField className="mb-3" value={q} onChange={setQ} placeholder="חיפוש לפי שם או מייל…" />
      {list.length ? (
        <ListCard>
          {list.map((m) => (
            <ListRow
              key={m._id}
              onClick={() => setEditing(m)}
              chevron
              title={m.name}
              meta={<span className="num">{m.email}</span>}
              extra={<TagChips tags={m.tag_ids.map((id) => tagById.get(id)).filter((t) => !!t)} />}
              trailing={
                m.linked ? <Badge variant="success">מחובר</Badge> : <Badge variant="neutral">טרם התחבר</Badge>
              }
              desktopActions={
                <AdminRowActions
                  name={m.name}
                  busy={busy}
                  onEdit={() => setEditing(m)}
                  onDelete={() => remove(m)}
                />
              }
            />
          ))}
        </ListCard>
      ) : (
        <EmptyState title="לא נמצאו משתמשים" body="נסו חיפוש אחר." />
      )}
      <MemberSheet member={editing} tags={tags} onClose={() => setEditing(null)} />
    </section>
  );
}

function MemberSheet({ member, tags, onClose }: { member: Member | "new" | null; tags: Tag[]; onClose: () => void }) {
  const save = useMutation(api.admin.saveMember);
  const { busy, run, remove } = useAdminActions("member");
  const existing = member && member !== "new" ? member : null;
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [tagIds, setTagIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (!member) return;
    setName(existing?.name ?? "");
    setEmail(existing?.email ?? "");
    setTagIds(existing?.tag_ids ?? []);
  }, [member]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet
      open={!!member}
      onOpenChange={(o) => !o && onClose()}
      title={existing ? "עריכת משתמש" : "משתמש חדש"}
      description="המשתמש נכנס עם המייל הזה. ההכשרות קובעות אילו רשומות יראה."
      onOpenAutoFocus={(e) => e.preventDefault()}
      footer={
        <FormFooter
          busy={busy}
          onDelete={
            existing
              ? () => remove(existing, onClose)
              : undefined
          }
        />
      }
    >
      <form
        id="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => save({ id: existing?._id, name, email, tag_ids: tagIds as Id<"tags">[] }),
            existing ? "המשתמש עודכן" : "המשתמש נוסף",
            onClose,
          );
        }}
      >
        <Field label="שם מלא" htmlFor="m-name">
          <Input id="m-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="מייל" htmlFor="m-email" hint={existing?.linked ? "שינוי המייל ינתק את החשבון המחובר." : undefined}>
          <Input
            id="m-email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoCapitalize="off"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="text-left"
          />
        </Field>
        <Field label="הכשרות" hint="“כונן” יוצר תיק אישי אוטומטית. “מנהל” נותן גישה לכל הרשומות.">
          <TagPicker tags={tags} value={tagIds} onChange={setTagIds} />
        </Field>
      </form>
    </Sheet>
  );
}

// ---- Tags ------------------------------------------------------------------

function TagsSection() {
  const { tags, members } = useData();
  const [editing, setEditing] = React.useState<Tag | "new" | null>(null);
  const { busy, remove } = useAdminActions("tag");
  return (
    <section>
      <SectionBar count={tags.length} noun="הכשרות" addLabel="הכשרה חדשה" onAdd={() => setEditing("new")} />
      {tags.length ? (
        <ListCard>
          {tags.map((t) => (
            <ListRow
              key={t._id}
              onClick={() => setEditing(t)}
              chevron
              title={<TagChip tag={t} />}
              meta={
                <>
                  <span className="num">{members.filter((m) => m.tag_ids.includes(t._id)).length}</span> משתמשים
                </>
              }
              trailing={
                (t.is_admin || t.is_driver) && (
                  <span className="flex shrink-0 flex-wrap justify-end gap-1">
                    {t.is_admin && <Badge variant="outline">הרשאת מנהל</Badge>}
                    {t.is_driver && <Badge variant="outline">תיק כונן</Badge>}
                  </span>
                )
              }
              desktopActions={
                <AdminRowActions
                  name={t.name}
                  busy={busy}
                  onEdit={() => setEditing(t)}
                  onDelete={() => remove(t)}
                />
              }
            />
          ))}
        </ListCard>
      ) : (
        <EmptyState title="אין הכשרות" body="הוסיפו הכשרה כדי לשייך אנשים לרשומות." />
      )}
      <TagSheet tag={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function TagSheet({ tag, onClose }: { tag: Tag | "new" | null; onClose: () => void }) {
  const save = useMutation(api.admin.saveTag);
  const { busy, run, remove } = useAdminActions("tag");
  const existing = tag && tag !== "new" ? tag : null;
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<TagColor>("berry");
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [isDriver, setIsDriver] = React.useState(false);
  React.useEffect(() => {
    if (!tag) return;
    setName(existing?.name ?? "");
    setColor((existing?.color as TagColor) ?? "sky");
    setIsAdmin(existing?.is_admin ?? false);
    setIsDriver(existing?.is_driver ?? false);
  }, [tag]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet
      open={!!tag}
      onOpenChange={(o) => !o && onClose()}
      title={existing ? "עריכת הכשרה" : "הכשרה חדשה"}
      description="הכשרות משייכות אנשים לרשומות — מי שחולק הכשרה עם רשומה רואה ועורך אותה."
      onOpenAutoFocus={(e) => e.preventDefault()}
      footer={
        <FormFooter
          busy={busy}
          onDelete={
            existing
              ? () => remove(existing, onClose)
              : undefined
          }
        />
      }
    >
      <form
        id="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => save({ id: existing?._id, name, color, is_admin: isAdmin, is_driver: isDriver }),
            existing ? "ההכשרה עודכנה" : "ההכשרה נוספה",
            onClose,
          );
        }}
      >
        <Field label="שם" htmlFor="t-name">
          <Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="צבע">
          <div className="flex flex-wrap items-center gap-2" role="radiogroup">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn(
                  "h-[34px] w-[34px] cursor-pointer rounded-md border-[1.5px] p-1",
                  color === c ? "border-ink" : "border-line",
                )}
              >
                <span className="block h-full w-full rounded-[4px]" style={{ background: TAG_SWATCH[c] }} />
              </button>
            ))}
            {name && <TagChip tag={{ name, color }} className="ms-2" />}
          </div>
        </Field>
        <ListCard>
          <SwitchRow
            title="הרשאת מנהל"
            hint="גישה לכל הרשומות ולמסך הניהול"
            checked={isAdmin}
            onCheckedChange={setIsAdmin}
          />
          <SwitchRow
            title="כונן"
            hint="תיק אישי נוצר אוטומטית לכל בעל ההכשרה"
            checked={isDriver}
            onCheckedChange={setIsDriver}
          />
        </ListCard>
      </form>
    </Sheet>
  );
}

// ---- Catalog ---------------------------------------------------------------

function CatalogSection() {
  const { catalog } = useData();
  const [category, setCategory] = React.useState<"bls" | "als">("bls");
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<CatalogItem | "new" | null>(null);
  const { busy, remove } = useAdminActions("catalog");
  const inCat = catalog.filter((c) => c.category === category);
  const list = inCat.filter((c) => !q || normalize(`${c.name} ${c.note}`).includes(normalize(q)));

  return (
    <section>
      <Segmented
        value={category}
        onChange={setCategory}
        options={[
          { value: "bls", label: "BLS · אמבולנס וכוננים" },
          { value: "als", label: "ALS" },
        ]}
        className="mb-4"
      />
      <SectionBar count={inCat.length} noun="פריטים" addLabel="פריט חדש" onAdd={() => setEditing("new")} />
      <SearchField className="mb-3" value={q} onChange={setQ} placeholder="חיפוש פריט…" />
      {list.length ? (
        <ListCard>
          {list.map((c) => (
            <ListRow
              key={c._id}
              onClick={() => setEditing(c)}
              chevron
              title={c.name}
              meta={[c.unit, c.note].filter(Boolean).join(" · ") || undefined}
              desktopActions={
                <AdminRowActions
                  name={c.name}
                  busy={busy}
                  onEdit={() => setEditing(c)}
                  onDelete={() => remove(c)}
                />
              }
            />
          ))}
        </ListCard>
      ) : (
        <EmptyState title="אין פריטים" body={q ? "נסו חיפוש אחר." : "הוסיפו את הפריט הראשון לקטלוג."} />
      )}
      <CatalogSheet item={editing} defaultCategory={category} onClose={() => setEditing(null)} />
    </section>
  );
}

function CatalogSheet({
  item,
  defaultCategory,
  onClose,
}: {
  item: CatalogItem | "new" | null;
  defaultCategory: "bls" | "als";
  onClose: () => void;
}) {
  const save = useMutation(api.admin.saveCatalogItem);
  const { busy, run, remove } = useAdminActions("catalog");
  const existing = item && item !== "new" ? item : null;
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<"bls" | "als">("bls");
  const [unit, setUnit] = React.useState("");
  const [note, setNote] = React.useState("");
  React.useEffect(() => {
    if (!item) return;
    setName(existing?.name ?? "");
    setCategory(existing?.category ?? defaultCategory);
    setUnit(existing?.unit ?? "");
    setNote(existing?.note ?? "");
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet
      open={!!item}
      onOpenChange={(o) => !o && onClose()}
      title={existing ? "עריכת פריט" : "פריט חדש בקטלוג"}
      onOpenAutoFocus={(e) => e.preventDefault()}
      footer={
        <FormFooter
          busy={busy}
          onDelete={
            existing
              ? () => remove(existing, onClose)
              : undefined
          }
        />
      }
    >
      <form
        id="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => save({ id: existing?._id, name, category, unit, note }),
            existing ? "הפריט עודכן" : "הפריט נוסף לקטלוג",
            onClose,
          );
        }}
      >
        <Field label="שם הפריט" htmlFor="c-name">
          <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="קטלוג">
          <Segmented
            kind="radio"
            value={category}
            onChange={setCategory}
            options={[
              { value: "bls", label: "BLS" },
              { value: "als", label: "ALS" },
            ]}
          />
        </Field>
        <Field label="יחידה" htmlFor="c-unit" hint="לא חובה — למשל: יחידה, קופסה, זוג">
          <Input id="c-unit" value={unit} onChange={(e) => setUnit(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="הערה" htmlFor="c-note" hint="לא חובה">
          <Input id="c-note" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </Field>
      </form>
    </Sheet>
  );
}

// ---- Records ---------------------------------------------------------------

type RecordDoc = Snapshot["records"][number];

function RecordsSection() {
  const { records, tags, targetById } = useData();
  const [editing, setEditing] = React.useState<RecordDoc | "new" | null>(null);
  const [q, setQ] = React.useState("");
  const { busy, remove } = useAdminActions("record");
  const tagById = new Map(tags.map((t) => [t._id as string, t]));
  const list = [...records]
    .filter((r) => !q || normalize(`${r.name} ${r.station}`).includes(normalize(q)))
    .sort((a, b) => a.kind.localeCompare(b.kind) || heCompare(a.name, b.name));

  return (
    <section>
      <SectionBar count={records.length} noun="רשומות" addLabel="רשומה חדשה" onAdd={() => setEditing("new")} />
      <SearchField className="mb-3" value={q} onChange={setQ} placeholder="חיפוש לפי שם או תחנה…" />
      {list.length ? (
        <ListCard>
          {list.map((r) => (
            <ListRow
              key={r._id}
              onClick={() => setEditing(r)}
              chevron
              leading={<TargetIcon kind={r.kind} />}
              title={r.name}
              meta={`${KIND_LABEL[r.kind]} · ${r.station || "ללא שיוך"}`}
              extra={<TagChips tags={r.tag_ids.map((id) => tagById.get(id)).filter((t) => !!t)} />}
              trailing={<CountBadge count={targetById.get(r._id)?.shortages.length ?? 0} />}
              desktopActions={
                <AdminRowActions
                  name={r.name}
                  busy={busy}
                  onEdit={() => setEditing(r)}
                  onDelete={() => remove(r)}
                />
              }
            />
          ))}
        </ListCard>
      ) : (
        <EmptyState title="לא נמצאו רשומות" body={q ? "נסו חיפוש אחר." : "הוסיפו את הרשומה הראשונה."} />
      )}
      <RecordSheet record={editing} tags={tags} onClose={() => setEditing(null)} />
    </section>
  );
}

function RecordSheet({ record, tags, onClose }: { record: RecordDoc | "new" | null; tags: Tag[]; onClose: () => void }) {
  const save = useMutation(api.admin.saveRecord);
  const { busy, run, remove } = useAdminActions("record");
  const existing = record && record !== "new" ? record : null;
  const [name, setName] = React.useState("");
  const [kind, setKind] = React.useState<"ambulance" | "als">("ambulance");
  const [station, setStation] = React.useState("");
  const [tagIds, setTagIds] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");
  React.useEffect(() => {
    if (!record) return;
    setName(existing?.name ?? "");
    setKind(existing?.kind ?? "ambulance");
    setStation(existing ? existing.station : "תחנת בית אל");
    setTagIds(existing?.tag_ids ?? tags.filter((t) => t.is_admin).map((t) => t._id));
    setNote(existing?.note ?? "");
  }, [record]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet
      open={!!record}
      onOpenChange={(o) => !o && onClose()}
      title={existing ? "עריכת רשומה" : "רשומה חדשה"}
      description="אמבולנס או ציוד ALS. ההכשרות קובעות מי רואה ועורך את הרשומה."
      onOpenAutoFocus={(e) => e.preventDefault()}
      footer={
        <FormFooter
          busy={busy}
          onDelete={
            existing
              ? () => remove(existing, onClose)
              : undefined
          }
        />
      }
    >
      <form
        id="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => save({ id: existing?._id, name, kind, station, tag_ids: tagIds as Id<"tags">[], note }),
            existing ? "הרשומה עודכנה" : "הרשומה נוספה",
            onClose,
          );
        }}
      >
        <Field label="שם / מספר" htmlFor="r-name">
          <Input id="r-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="סוג" hint={existing ? "אי אפשר לשנות סוג כשיש ברשומה חוסרים פעילים." : undefined}>
          <Segmented
            kind="radio"
            value={kind}
            onChange={setKind}
            options={[
              { value: "ambulance", label: "אמבולנס (BLS)" },
              { value: "als", label: "ציוד ALS" },
            ]}
          />
        </Field>
        <Field label="תחנה / שיוך" htmlFor="r-station" hint="ריק = ללא שיוך">
          <Input id="r-station" value={station} onChange={(e) => setStation(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="הכשרות עם גישה">
          <TagPicker tags={tags} value={tagIds} onChange={setTagIds} />
        </Field>
        <Field label="הערה" htmlFor="r-note" hint="לא חובה">
          <Input id="r-note" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </Field>
      </form>
    </Sheet>
  );
}
