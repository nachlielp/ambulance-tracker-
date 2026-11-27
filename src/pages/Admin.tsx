import * as React from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { useData } from "@/lib/data";
import { errorMessage, heCompare, normalize, type CatalogItem, type Snapshot, type Tag } from "@/lib/app";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { Sheet } from "@/components/Sheet";
import {
  EmptyState,
  PageHeader,
  TAG_COLORS,
  TAG_SWATCH,
  TagChip,
  TagPicker,
  TargetIcon,
  type TagColor,
} from "@/components/bits";
import { IconChevronForward, IconPlus, IconSearch, IconTrash } from "@/components/Icons";

type Section = "members" | "tags" | "catalog" | "records";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "members", label: "משתמשים" },
  { value: "tags", label: "הכשרות" },
  { value: "catalog", label: "קטלוג" },
  { value: "records", label: "רשומות" },
];

export function AdminPage() {
  const [section, setSection] = React.useState<Section>("members");
  return (
    <div>
      <PageHeader kicker="למנהלי הצוות" title="ניהול" />
      <Segmented value={section} onChange={setSection} options={SECTIONS} className="mb-5" />
      {section === "members" && <MembersSection />}
      {section === "tags" && <TagsSection />}
      {section === "catalog" && <CatalogSection />}
      {section === "records" && <RecordsSection />}
    </div>
  );
}

// ---- Shared bits -----------------------------------------------------------

function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("grid gap-1 rounded-lg border-[1.5px] border-line bg-white p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 min-w-0 cursor-pointer truncate rounded-md px-1 text-[12px] font-bold transition-colors min-[360px]:text-[13px]",
            o.value === value ? "bg-tint text-brand" : "text-muted hover:bg-paper-dark hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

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
    <div className="mb-3 flex items-center justify-between gap-3">
      <p className="text-sm text-muted">
        <span className="num font-bold text-ink">{count}</span> {noun}
      </p>
      <Button variant="primary" onClick={onAdd}>
        <IconPlus className="text-base" />
        {addLabel}
      </Button>
    </div>
  );
}

function RowButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-start transition-colors hover:bg-[#fff7f8] active:bg-paper"
      >
        <div className="min-w-0 flex-1">{children}</div>
        <IconChevronForward className="shrink-0 text-base text-muted" />
      </button>
    </li>
  );
}

/** Save / delete plumbing shared by every admin form sheet. */
function useFormActions() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = React.useState(false);
  const run = async (fn: () => Promise<unknown>, done: string, close: () => void) => {
    setBusy(true);
    try {
      await fn();
      toast(done, "success");
      close();
    } catch (err) {
      toast(errorMessage(err), "danger");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (
    what: string,
    description: string,
    fn: () => Promise<unknown>,
    close: () => void,
  ) => {
    const ok = await confirm({
      title: `למחוק את ${what}?`,
      description,
      confirmText: "מחיקה",
      cancelText: "ביטול",
      variant: "danger",
    });
    if (ok) await run(fn, "נמחק", close);
  };
  return { busy, run, remove };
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
  const list = members.filter((m) => !q || normalize(`${m.name} ${m.email}`).includes(normalize(q)));
  const tagById = new Map(tags.map((t) => [t._id as string, t]));

  return (
    <section>
      <SectionBar count={members.length} noun="משתמשים" addLabel="משתמש חדש" onAdd={() => setEditing("new")} />
      <SearchBox value={q} onChange={setQ} placeholder="חיפוש לפי שם או מייל…" />
      <ul className="card divide-y-[1.5px] divide-line overflow-hidden">
        {list.map((m) => (
          <RowButton key={m._id} onClick={() => setEditing(m)}>
            <div className="flex items-center gap-2">
              <span className="truncate text-[15px] font-bold">{m.name}</span>
              {m.linked ? (
                <Badge variant="success">מחובר</Badge>
              ) : (
                <Badge variant="neutral">טרם התחבר</Badge>
              )}
            </div>
            <p className="truncate text-xs text-muted">
              <span className="num">{m.email}</span>
            </p>
            {m.tag_ids.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {m.tag_ids.map((id) => tagById.get(id)).filter(Boolean).map((t) => (
                  <TagChip key={t!._id} tag={t!} className="px-1.5 text-[11px]" />
                ))}
              </div>
            )}
          </RowButton>
        ))}
      </ul>
      {!list.length && <p className="py-6 text-center text-sm text-muted">לא נמצאו משתמשים.</p>}
      <MemberSheet member={editing} tags={tags} onClose={() => setEditing(null)} />
    </section>
  );
}

function MemberSheet({ member, tags, onClose }: { member: Member | "new" | null; tags: Tag[]; onClose: () => void }) {
  const save = useMutation(api.admin.saveMember);
  const del = useMutation(api.admin.deleteMember);
  const { busy, run, remove } = useFormActions();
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
              ? () =>
                  remove(existing.name, "גם תיק הכונן שלו והחוסרים הפעילים בו יימחקו.", () => del({ id: existing._id }), onClose)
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
  return (
    <section>
      <SectionBar count={tags.length} noun="הכשרות" addLabel="הכשרה חדשה" onAdd={() => setEditing("new")} />
      <ul className="card divide-y-[1.5px] divide-line overflow-hidden">
        {tags.map((t) => {
          const count = members.filter((m) => m.tag_ids.includes(t._id)).length;
          return (
            <RowButton key={t._id} onClick={() => setEditing(t)}>
              <div className="flex flex-wrap items-center gap-2">
                <TagChip tag={t} />
                {t.is_admin && <Badge variant="outline">הרשאת מנהל</Badge>}
                {t.is_driver && <Badge variant="outline">תיק כונן</Badge>}
              </div>
              <p className="mt-1 text-xs text-muted">
                <span className="num">{count}</span> משתמשים
              </p>
            </RowButton>
          );
        })}
      </ul>
      <TagSheet tag={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function TagSheet({ tag, onClose }: { tag: Tag | "new" | null; onClose: () => void }) {
  const save = useMutation(api.admin.saveTag);
  const del = useMutation(api.admin.deleteTag);
  const { busy, run, remove } = useFormActions();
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
              ? () => remove(existing.name, "ההכשרה תוסר מכל המשתמשים והרשומות.", () => del({ id: existing._id }), onClose)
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
        <div className="card divide-y-[1.5px] divide-line">
          <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
            <span>
              <span className="block text-sm font-bold">הרשאת מנהל</span>
              <span className="block text-xs text-muted">גישה לכל הרשומות ולמסך הניהול</span>
            </span>
            <Switch checked={isAdmin} onCheckedChange={setIsAdmin} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
            <span>
              <span className="block text-sm font-bold">כונן</span>
              <span className="block text-xs text-muted">תיק אישי נוצר אוטומטית לכל בעל ההכשרה</span>
            </span>
            <Switch checked={isDriver} onCheckedChange={setIsDriver} />
          </label>
        </div>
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
      <SearchBox value={q} onChange={setQ} placeholder="חיפוש פריט…" />
      {list.length ? (
        <ul className="card divide-y-[1.5px] divide-line overflow-hidden">
          {list.map((c) => (
            <RowButton key={c._id} onClick={() => setEditing(c)}>
              <p className="text-[15px] font-bold">{c.name}</p>
              {(c.unit || c.note) && (
                <p className="truncate text-xs text-muted">{[c.unit, c.note].filter(Boolean).join(" · ")}</p>
              )}
            </RowButton>
          ))}
        </ul>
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
  const del = useMutation(api.admin.deleteCatalogItem);
  const { busy, run, remove } = useFormActions();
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
              ? () =>
                  remove(existing.name, "חוסרים קיימים של הפריט יישארו ברשימות עם שמו.", () => del({ id: existing._id }), onClose)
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
  const tagById = new Map(tags.map((t) => [t._id as string, t]));
  const sorted = [...records].sort((a, b) => a.kind.localeCompare(b.kind) || heCompare(a.name, b.name));

  return (
    <section>
      <SectionBar count={records.length} noun="רשומות" addLabel="רשומה חדשה" onAdd={() => setEditing("new")} />
      <ul className="card divide-y-[1.5px] divide-line overflow-hidden">
        {sorted.map((r) => (
          <RowButton key={r._id} onClick={() => setEditing(r)}>
            <div className="flex items-center gap-3">
              <TargetIcon kind={r.kind} className="h-9 w-9 text-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">{r.name}</p>
                <p className="truncate text-xs text-muted">
                  {r.kind === "als" ? "ALS" : "אמבולנס"} · {r.station || "ללא שיוך"} ·{" "}
                  <span className="num">{targetById.get(r._id)?.shortages.length ?? 0}</span> חוסרים
                </p>
              </div>
            </div>
            {r.tag_ids.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {r.tag_ids.map((id) => tagById.get(id)).filter(Boolean).map((t) => (
                  <TagChip key={t!._id} tag={t!} className="px-1.5 text-[11px]" />
                ))}
              </div>
            )}
          </RowButton>
        ))}
      </ul>
      <RecordSheet record={editing} tags={tags} onClose={() => setEditing(null)} />
    </section>
  );
}

function RecordSheet({ record, tags, onClose }: { record: RecordDoc | "new" | null; tags: Tag[]; onClose: () => void }) {
  const save = useMutation(api.admin.saveRecord);
  const del = useMutation(api.admin.deleteRecord);
  const { busy, run, remove } = useFormActions();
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
              ? () => remove(existing.name, "גם החוסרים הפעילים ברשומה יימחקו.", () => del({ id: existing._id }), onClose)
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

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative mb-3">
      <IconSearch className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-base text-muted" />
      <input
        className="input ps-9"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="חיפוש"
      />
    </div>
  );
}
