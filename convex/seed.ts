import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

/**
 * Demo data reproduced from the base44 POC screenshots (26.11.2026).
 * Run: npx convex run seed:demo            (only when the DB is empty)
 *      npx convex run seed:demo '{"reset":true}'  (wipes everything first)
 */

const TAGS = [
  { key: "admin", name: "מנהל", color: "berry", is_admin: true, is_driver: false },
  { key: "driver", name: "כונן", color: "amber", is_admin: false, is_driver: true },
  { key: "senior", name: "חובש בכיר", color: "sky", is_admin: false, is_driver: false },
  { key: "mar", name: "מע״ר", color: "slate", is_admin: false, is_driver: false },
  { key: "medic", name: "חובש", color: "teal", is_admin: false, is_driver: false },
  { key: "ems_driver", name: "נהג", color: "slate", is_admin: false, is_driver: false },
  { key: "paramedic", name: "פראמדיק", color: "violet", is_admin: false, is_driver: false },
] as const;
type TagKey = (typeof TAGS)[number]["key"];

const MEMBERS: { name: string; email: string; tags: TagKey[] }[] = [
  { name: "איתי לוי", email: "itai.levi@example.com", tags: ["driver", "senior"] },
  { name: "דנה כהן", email: "dana.cohen@example.com", tags: ["admin", "driver", "senior"] },
  { name: "יוסי ברק", email: "yossi.barak@example.com", tags: ["driver", "medic"] },
  { name: "יהודה אייזנברג", email: "yehuda.eisenberg@example.com", tags: ["driver", "ems_driver"] },
  { name: "מיכל אזולאי", email: "michal.azulay@example.com", tags: ["driver", "mar"] },
  { name: "מנהל", email: "manager@example.com", tags: ["admin", "driver"] },
  { name: "פראמדיק", email: "paramedic@example.com", tags: ["driver", "paramedic"] },
];

const ALL_BLS: TagKey[] = ["admin", "driver", "senior", "mar", "medic", "ems_driver"];
const RECORDS: { name: string; kind: "ambulance" | "als"; station: string; tags: TagKey[] }[] = [
  { name: "3002", kind: "ambulance", station: "", tags: ALL_BLS },
  { name: "725", kind: "ambulance", station: "", tags: ALL_BLS },
  { name: "אמבולנס 101", kind: "ambulance", station: "תחנת בית אל", tags: ["admin", "medic", "ems_driver", "mar"] },
  { name: "אמבולנס 102", kind: "ambulance", station: "תחנת בית אל", tags: ["admin", "medic", "ems_driver", "mar"] },
  { name: "ציוד ALS 3002", kind: "als", station: "", tags: ["admin", "paramedic"] },
  { name: "תיק ALS — צוות א׳", kind: "als", station: "צוות א׳", tags: ["admin", "paramedic"] },
  { name: "תיק ALS — צוות ב׳", kind: "als", station: "צוות ב׳", tags: ["admin", "paramedic"] },
  { name: "ניידת טיפול נמרץ 701", kind: "als", station: "תחנת בית אל", tags: ["admin", "paramedic"] },
];

const BLS_ITEMS = [
  "תחבושת אלסטית 10 ס״מ",
  "תחבושת אישית",
  "פד גזה סטרילי",
  "כפפות ניטריל (M)",
  "מסכת חמצן מבוגר",
  "מזרק 10 מ״ל",
  "שקית הקאה",
  "מדבקות חוסם עורקים",
  "פנס בדיקה",
  "תמיסת NaCl 0.9% 500 מ״ל",
  "כפפות ניטריל (L)",
  "מסכת חמצן ילדים",
  "צווארון מתכוונן מבוגר",
  "אמבו מבוגר",
  "חוסם עורקים CAT",
  "משולש בד",
  "שמיכה תרמית",
  "סד SAM",
  "סטיקים למד סוכר",
  "פלסטרים",
];
const ALS_ITEMS = [
  "אמיודרון 150 מ״ג",
  "קנולה 18G",
  "נייר למדפסת אק״ג",
  "אדרנלין 1 מ״ג",
  "קנולה 20G",
  "סט עירוי",
  "צינור אנדוטרכאלי 7.5",
  "מדבקות דפיברילטור",
  "אטרופין 1 מ״ג",
  "גלוקוז 50%",
];

/** 26.11.2026 at HH:MM Israel time (UTC+2 in November). */
const at = (hhmm: string) => Date.parse(`2026-11-26T${hhmm}:00+02:00`);

// [time, member, record (or kit owner via "kit:"), item, quantity, status, completed_by]
const SHORTAGES: [string, string, string, string, number, "active" | "completed", string?][] = [
  ["05:50", "דנה כהן", "אמבולנס 101", "תחבושת אלסטית 10 ס״מ", 4, "active"],
  ["05:40", "איתי לוי", "אמבולנס 102", "מדבקות חוסם עורקים", 1, "completed", "איתי לוי"],
  ["05:30", "יוסי ברק", "kit:יוסי ברק", "מזרק 10 מ״ל", 5, "completed", "יוסי ברק"],
  ["05:45", "איתי לוי", "kit:איתי לוי", "תחבושת אישית", 2, "active"],
  ["06:04", "דנה כהן", "3002", "תחבושת אלסטית 10 ס״מ", 4, "active"],
  ["06:04", "דנה כהן", "3002", "פד גזה סטרילי", 1, "active"],
  ["06:04", "דנה כהן", "3002", "מדבקות חוסם עורקים", 1, "active"],
  ["06:04", "דנה כהן", "3002", "שקית הקאה", 5, "active"],
  ["06:05", "דנה כהן", "725", "פד גזה סטרילי", 4, "active"],
  ["06:05", "דנה כהן", "725", "פנס בדיקה", 3, "active"],
  ["06:05", "דנה כהן", "725", "תמיסת NaCl 0.9% 500 מ״ל", 1, "active"],
  ["06:05", "דנה כהן", "ציוד ALS 3002", "אמיודרון 150 מ״ג", 1, "active"],
  ["06:05", "דנה כהן", "ציוד ALS 3002", "קנולה 18G", 1, "active"],
  ["06:05", "דנה כהן", "ציוד ALS 3002", "נייר למדפסת אק״ג", 1, "active"],
  ["06:06", "דנה כהן", "kit:דנה כהן", "כפפות ניטריל (M)", 1, "active"],
  ["06:36", "מנהל", "3002", "תחבושת אישית", 3, "active"],
  ["10:49", "יוסי ברק", "3002", "מסכת חמצן מבוגר", 3, "active"],
];

type Act = "create" | "update" | "complete" | "delete" | "export" | "admin";
// [time, member, action, record_kind, record_name, item_name, quantity, detail] — oldest first
const ACTIVITY: [string, string, Act, string, string, string, number, string][] = [
  ["05:55", "דנה כהן", "create", "ambulance", "אמבולנס 101", "תחבושת אלסטית 10 ס״מ", 4, "פתיחת חוסר"],
  ["05:55", "איתי לוי", "complete", "ambulance", "אמבולנס 102", "מדבקות חוסם עורקים", 1, "הושלם"],
  ["05:55", "יוסי ברק", "update", "driver", "תיק הכונן — יוסי ברק", "מזרק 10 מ״ל", 5, "3 → 5"],
  ["05:55", "מיכל אזולאי", "export", "", "3 רשומות", "", 0, "לפי רשומה · 3002, 725, אמבולנס 101"],
  ["06:01", "דנה כהן", "admin", "", "ניהול רשומות", "אמבולנס 101", 0, "עדכון רשומה והרשאות"],
  ["06:01", "דנה כהן", "admin", "", "ניהול רשומות", "אמבולנס 102", 0, "עדכון רשומה והרשאות"],
  ["06:01", "דנה כהן", "admin", "", "ניהול רשומות", "תיק ALS — צוות ב׳", 0, "עדכון רשומה והרשאות"],
  ["06:01", "דנה כהן", "admin", "", "ניהול רשומות", "ניידת טיפול נמרץ 701", 0, "עדכון רשומה והרשאות"],
  ["06:01", "דנה כהן", "admin", "", "ניהול רשומות", "תיק ALS — צוות א׳", 0, "עדכון רשומה והרשאות"],
  ["06:02", "דנה כהן", "admin", "", "ניהול רשומות", "3002", 0, "עדכון רשומה והרשאות"],
  ["06:03", "דנה כהן", "admin", "", "ניהול רשומות", "725", 0, "עדכון רשומה והרשאות"],
  ["06:03", "דנה כהן", "admin", "", "ניהול רשומות", "ציוד ALS 3002", 0, "הוספת רשומה"],
  ["06:03", "דנה כהן", "admin", "", "ניהול רשומות", "ציוד ALS 3002", 0, "עדכון רשומה והרשאות"],
  ["06:04", "דנה כהן", "create", "ambulance", "3002", "תחבושת אלסטית 10 ס״מ", 4, "פתיחת חוסר"],
  ["06:04", "דנה כהן", "create", "ambulance", "3002", "פד גזה סטרילי", 1, "פתיחת חוסר"],
  ["06:04", "דנה כהן", "create", "ambulance", "3002", "מדבקות חוסם עורקים", 1, "פתיחת חוסר"],
  ["06:04", "דנה כהן", "create", "ambulance", "3002", "שקית הקאה", 6, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "ambulance", "725", "פד גזה סטרילי", 4, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "ambulance", "725", "פנס בדיקה", 3, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "ambulance", "725", "תמיסת NaCl 0.9% 500 מ״ל", 1, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "als", "ציוד ALS 3002", "אמיודרון 150 מ״ג", 1, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "als", "ציוד ALS 3002", "קנולה 18G", 1, "פתיחת חוסר"],
  ["06:05", "דנה כהן", "create", "als", "ציוד ALS 3002", "נייר למדפסת אק״ג", 1, "פתיחת חוסר"],
  ["06:06", "דנה כהן", "create", "driver", "תיק הכונן — דנה כהן", "כפפות ניטריל (M)", 1, "פתיחת חוסר"],
  ["06:06", "דנה כהן", "export", "", "5 רשומות", "", 0, "לפי רשומה · 3002, 725, ציוד ALS 3002, תיק הכונן — איתי לוי, תיק הכונן — דנה כהן"],
  ["06:07", "דנה כהן", "admin", "", "ניהול משתמשים", "מיכל אזולאי", 0, "הוספת משתמש"],
  ["06:17", "דנה כהן", "admin", "", "ניהול משתמשים", "יהודה אייזנברג", 0, "הוספת משתמש"],
  ["06:24", "דנה כהן", "admin", "", "ניהול משתמשים", "יהודה אייזנברג", 0, "עדכון משתמש והכשרות"],
  ["06:28", "דנה כהן", "update", "ambulance", "3002", "שקית הקאה", 5, "6 → 5"],
  ["06:32", "דנה כהן", "admin", "", "ניהול משתמשים", "מנהל", 0, "הוספת משתמש"],
  ["06:32", "מנהל", "admin", "", "ניהול משתמשים", "פראמדיק", 0, "הוספת משתמש"],
  ["06:33", "מנהל", "admin", "", "ניהול משתמשים", "פראמדיק", 0, "עדכון משתמש והכשרות"],
  ["06:34", "מנהל", "export", "", "5 רשומות", "", 0, "לפי רשומה · 3002, 725, ציוד ALS 3002, תיק הכונן — איתי לוי, תיק הכונן — דנה כהן"],
  ["06:36", "מנהל", "create", "ambulance", "3002", "תחבושת אישית", 1, "פתיחת חוסר"],
  ["07:05", "דנה כהן", "update", "ambulance", "3002", "תחבושת אישית", 2, "1 → 2"],
  ["07:05", "דנה כהן", "update", "ambulance", "3002", "תחבושת אישית", 3, "2 → 3"],
  ["10:49", "יוסי ברק", "create", "ambulance", "3002", "מסכת חמצן מבוגר", 3, "פתיחת חוסר"],
];

const TABLES = [
  "activity",
  "shortages",
  "driver_files",
  "records",
  "catalog_items",
  "members",
  "tags",
] as const;

export const demo = internalMutation({
  args: { reset: v.optional(v.boolean()) },
  returns: v.string(),
  handler: async (ctx, { reset }) => {
    if (reset) {
      for (const table of TABLES) {
        for (const row of await ctx.db.query(table).collect()) await ctx.db.delete(row._id);
      }
    } else if ((await ctx.db.query("tags").first()) || (await ctx.db.query("members").first())) {
      return "skipped: database is not empty (pass reset:true to wipe and reseed)";
    }

    const tagIds = {} as Record<TagKey, Id<"tags">>;
    for (const [i, t] of TAGS.entries()) {
      tagIds[t.key] = await ctx.db.insert("tags", {
        name: t.name,
        color: t.color,
        is_admin: t.is_admin,
        is_driver: t.is_driver,
        sort: i + 1,
      });
    }

    const memberIds: Record<string, Id<"members">> = {};
    const kitIds: Record<string, Id<"driver_files">> = {};
    for (const m of MEMBERS) {
      const id = await ctx.db.insert("members", {
        name: m.name,
        email: m.email,
        tag_ids: m.tags.map((k) => tagIds[k]),
      });
      memberIds[m.name] = id;
      if (m.tags.includes("driver")) {
        kitIds[m.name] = await ctx.db.insert("driver_files", { member_id: id, member_name: m.name });
      }
    }

    const recordIds: Record<string, { id: Id<"records">; kind: "ambulance" | "als" }> = {};
    for (const r of RECORDS) {
      const id = await ctx.db.insert("records", {
        name: r.name,
        kind: r.kind,
        station: r.station,
        tag_ids: r.tags.map((k) => tagIds[k]),
        note: "",
      });
      recordIds[r.name] = { id, kind: r.kind };
    }

    const itemIds: Record<string, Id<"catalog_items">> = {};
    for (const [category, names] of [["bls", BLS_ITEMS], ["als", ALS_ITEMS]] as const) {
      for (const [i, name] of names.entries()) {
        itemIds[name] = await ctx.db.insert("catalog_items", {
          name,
          category,
          unit: "",
          note: "",
          sort: i + 1,
        });
      }
    }

    for (const [time, by, target, item, quantity, status, completedBy] of SHORTAGES) {
      const isKit = target.startsWith("kit:");
      const owner = target.slice(4);
      const record_kind = isKit ? ("driver" as const) : recordIds[target].kind;
      const record_id = isKit ? kitIds[owner] : recordIds[target].id;
      await ctx.db.insert("shortages", {
        record_kind,
        record_id,
        record_name: isKit ? `תיק הכונן — ${owner}` : target,
        item_id: itemIds[item],
        item_name: item,
        quantity,
        note: "",
        status,
        created_by_name: by,
        created_by_member_id: memberIds[by],
        opened_at: at(time),
        ...(status === "completed"
          ? { completed_at: at("05:55"), completed_by_name: completedBy }
          : {}),
      });
    }

    for (const [time, member, action, record_kind, record_name, item_name, quantity, detail] of ACTIVITY) {
      await ctx.db.insert("activity", {
        at: at(time),
        member_name: member,
        action,
        record_kind,
        record_name,
        item_name,
        quantity,
        detail,
      });
    }

    return `seeded ${TAGS.length} tags, ${MEMBERS.length} members, ${RECORDS.length} records, ${
      BLS_ITEMS.length + ALS_ITEMS.length
    } catalog items, ${SHORTAGES.length} shortages, ${ACTIVITY.length} activity rows`;
  },
});
