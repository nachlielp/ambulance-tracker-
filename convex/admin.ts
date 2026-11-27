import { v } from "convex/values";
import { mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { catalogCategory, recordKind, tagColor } from "./schema";
import { fail, logActivity, memberIsAdmin, memberIsDriver, requireAdmin } from "./lib";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** At least one member must keep an admin tag, or nobody could manage the team. */
function assertAdminRemains(members: Pick<Doc<"members">, "tag_ids">[], tags: Doc<"tags">[], message: string) {
  if (!members.some((m) => memberIsAdmin(m, tags))) fail(message);
}

/** Keeps driver kits in sync with tags: driver tag ⇒ kit exists, and the kit shows the current name. */
async function syncDriverFile(ctx: MutationCtx, member: Doc<"members">, tags: Doc<"tags">[]) {
  const file = await ctx.db
    .query("driver_files")
    .withIndex("by_member", (q) => q.eq("member_id", member._id))
    .unique();
  if (memberIsDriver(member, tags) && !file) {
    await ctx.db.insert("driver_files", { member_id: member._id, member_name: member.name });
  }
  if (file && file.member_name !== member.name) {
    await ctx.db.patch(file._id, { member_name: member.name });
  }
}

// ---- Tags ----------------------------------------------------------------

export const saveTag = mutation({
  args: {
    id: v.optional(v.id("tags")),
    name: v.string(),
    color: tagColor,
    is_admin: v.boolean(),
    is_driver: v.boolean(),
  },
  returns: v.id("tags"),
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const name = args.name.trim();
    if (!name) fail("נא להזין שם הכשרה");
    const tags = await ctx.db.query("tags").collect();
    if (tags.some((t) => t._id !== args.id && t.name.trim() === name)) {
      fail("כבר קיימת הכשרה בשם הזה");
    }
    const fields = { name, color: args.color, is_admin: args.is_admin, is_driver: args.is_driver };
    const nextTags = args.id
      ? tags.map((t) => (t._id === args.id ? { ...t, ...fields } : t))
      : tags;
    const members = await ctx.db.query("members").collect();
    assertAdminRemains(members, nextTags, "חייבת להישאר לפחות הכשרת מנהל אחת עם מנהל פעיל");

    let id: Id<"tags">;
    if (args.id) {
      await ctx.db.patch(args.id, fields);
      id = args.id;
    } else {
      id = await ctx.db.insert("tags", { ...fields, sort: tags.length + 1 });
    }
    if (args.is_driver) {
      const updatedTags = await ctx.db.query("tags").collect();
      for (const m of members.filter((m) => m.tag_ids.includes(id))) {
        await syncDriverFile(ctx, m, updatedTags);
      }
    }
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול הכשרות",
      item_name: name,
      detail: args.id ? "עדכון הכשרה" : "הוספת הכשרה",
    });
    return id;
  },
});

export const deleteTag = mutation({
  args: { id: v.id("tags") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const viewer = await requireAdmin(ctx);
    const tag = await ctx.db.get(id);
    if (!tag) return null;
    const tags = (await ctx.db.query("tags").collect()).filter((t) => t._id !== id);
    const members = await ctx.db.query("members").collect();
    const strippedMembers = members.map((m) => ({ ...m, tag_ids: m.tag_ids.filter((t) => t !== id) }));
    assertAdminRemains(strippedMembers, tags, "לא ניתן למחוק — חייבת להישאר הכשרת מנהל עם מנהל פעיל");
    for (const m of members.filter((m) => m.tag_ids.includes(id))) {
      await ctx.db.patch(m._id, { tag_ids: m.tag_ids.filter((t) => t !== id) });
    }
    for (const r of await ctx.db.query("records").collect()) {
      if (r.tag_ids.includes(id)) {
        await ctx.db.patch(r._id, { tag_ids: r.tag_ids.filter((t) => t !== id) });
      }
    }
    await ctx.db.delete(id);
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול הכשרות",
      item_name: tag.name,
      detail: "מחיקת הכשרה",
    });
    return null;
  },
});

// ---- Members ---------------------------------------------------------------

export const saveMember = mutation({
  args: {
    id: v.optional(v.id("members")),
    name: v.string(),
    email: v.string(),
    tag_ids: v.array(v.id("tags")),
  },
  returns: v.id("members"),
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    if (!name) fail("נא להזין שם מלא");
    if (!EMAIL_RE.test(email)) fail("כתובת המייל אינה תקינה");
    const members = await ctx.db.query("members").collect();
    if (members.some((m) => m._id !== args.id && m.email === email)) {
      fail("כבר קיים משתמש עם כתובת המייל הזו");
    }
    const tags = await ctx.db.query("tags").collect();
    const tag_ids = [...new Set(args.tag_ids)].filter((t) => tags.some((x) => x._id === t));
    const next = args.id
      ? members.map((m) => (m._id === args.id ? { ...m, tag_ids } : m))
      : [...members, { tag_ids }];
    assertAdminRemains(next, tags, "חייב להישאר לפחות מנהל פעיל אחד");

    let id: Id<"members">;
    if (args.id) {
      const prev = await ctx.db.get(args.id);
      if (!prev) fail("המשתמש לא נמצא");
      // Changing the email unlinks the old Clerk account so the new address can sign in.
      const unlink = prev.email !== email ? { clerk_user_id: undefined } : {};
      await ctx.db.patch(args.id, { name, email, tag_ids, ...unlink });
      id = args.id;
    } else {
      id = await ctx.db.insert("members", { name, email, tag_ids });
    }
    await syncDriverFile(ctx, (await ctx.db.get(id))!, tags);
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול משתמשים",
      item_name: name,
      detail: args.id ? "עדכון משתמש והכשרות" : "הוספת משתמש",
    });
    return id;
  },
});

export const deleteMember = mutation({
  args: { id: v.id("members") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const viewer = await requireAdmin(ctx);
    const member = await ctx.db.get(id);
    if (!member) return null;
    const tags = await ctx.db.query("tags").collect();
    const rest = (await ctx.db.query("members").collect()).filter((m) => m._id !== id);
    assertAdminRemains(rest, tags, "לא ניתן למחוק — חייב להישאר לפחות מנהל אחד");
    const file = await ctx.db
      .query("driver_files")
      .withIndex("by_member", (q) => q.eq("member_id", id))
      .unique();
    if (file) {
      const open = await ctx.db
        .query("shortages")
        .withIndex("by_record", (q) => q.eq("record_id", file._id).eq("status", "active"))
        .collect();
      for (const s of open) await ctx.db.delete(s._id);
      await ctx.db.delete(file._id);
    }
    await ctx.db.delete(id);
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול משתמשים",
      item_name: member.name,
      detail: "מחיקת משתמש",
    });
    return null;
  },
});

// ---- Records ---------------------------------------------------------------

export const saveRecord = mutation({
  args: {
    id: v.optional(v.id("records")),
    name: v.string(),
    kind: recordKind,
    station: v.string(),
    tag_ids: v.array(v.id("tags")),
    note: v.string(),
  },
  returns: v.id("records"),
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const name = args.name.trim();
    if (!name) fail("נא להזין שם רשומה");
    const fields = {
      name,
      kind: args.kind,
      station: args.station.trim(),
      tag_ids: [...new Set(args.tag_ids)],
      note: args.note.trim(),
    };
    let id: Id<"records">;
    if (args.id) {
      const prev = await ctx.db.get(args.id);
      if (!prev) fail("הרשומה לא נמצאה");
      const open = await ctx.db
        .query("shortages")
        .withIndex("by_record", (q) => q.eq("record_id", args.id!).eq("status", "active"))
        .collect();
      if (prev.kind !== args.kind && open.length) {
        fail("לא ניתן לשנות סוג לרשומה עם חוסרים פעילים");
      }
      await ctx.db.patch(args.id, fields);
      if (prev.name !== name) {
        for (const s of open) await ctx.db.patch(s._id, { record_name: name });
      }
      id = args.id;
    } else {
      id = await ctx.db.insert("records", fields);
    }
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול רשומות",
      item_name: name,
      detail: args.id ? "עדכון רשומה והרשאות" : "הוספת רשומה",
    });
    return id;
  },
});

export const deleteRecord = mutation({
  args: { id: v.id("records") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const viewer = await requireAdmin(ctx);
    const record = await ctx.db.get(id);
    if (!record) return null;
    const open = await ctx.db
      .query("shortages")
      .withIndex("by_record", (q) => q.eq("record_id", id).eq("status", "active"))
      .collect();
    for (const s of open) await ctx.db.delete(s._id);
    await ctx.db.delete(id);
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול רשומות",
      item_name: record.name,
      detail: "מחיקת רשומה",
    });
    return null;
  },
});

// ---- Catalog ---------------------------------------------------------------

export const saveCatalogItem = mutation({
  args: {
    id: v.optional(v.id("catalog_items")),
    name: v.string(),
    category: catalogCategory,
    unit: v.string(),
    note: v.string(),
  },
  returns: v.id("catalog_items"),
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const name = args.name.trim();
    if (!name) fail("נא להזין שם פריט");
    const same = await ctx.db
      .query("catalog_items")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .collect();
    if (same.some((i) => i._id !== args.id && i.name.trim() === name)) {
      fail("הפריט כבר קיים בקטלוג הזה");
    }
    const fields = { name, category: args.category, unit: args.unit.trim(), note: args.note.trim() };
    let id: Id<"catalog_items">;
    if (args.id) {
      await ctx.db.patch(args.id, fields);
      id = args.id;
    } else {
      const max = same.reduce((m, i) => Math.max(m, i.sort), 0);
      id = await ctx.db.insert("catalog_items", { ...fields, sort: max + 1 });
    }
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול קטלוג",
      item_name: name,
      detail: args.id ? "עדכון פריט" : "הוספת פריט",
    });
    return id;
  },
});

export const deleteCatalogItem = mutation({
  args: { id: v.id("catalog_items") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const viewer = await requireAdmin(ctx);
    const item = await ctx.db.get(id);
    if (!item) return null;
    // Existing shortages keep their item_name, so history stays readable.
    await ctx.db.delete(id);
    await logActivity(ctx, viewer, {
      action: "admin",
      record_name: "ניהול קטלוג",
      item_name: item.name,
      detail: "מחיקת פריט",
    });
    return null;
  },
});
