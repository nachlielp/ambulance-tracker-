import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { shortageKind } from "./schema";
import {
  clampQuantity,
  fail,
  getViewer,
  logActivity,
  requireViewer,
  resolveTarget,
  type Viewer,
} from "./lib";

async function editableShortage(ctx: MutationCtx, viewer: Viewer, id: Id<"shortages">) {
  const shortage = await ctx.db.get(id);
  if (!shortage) fail("החוסר כבר לא קיים");
  const target = await resolveTarget(ctx, viewer, shortage.record_kind, shortage.record_id);
  if (!target.canEdit) fail("אין לך הרשאת עריכה ברשומה הזו");
  return shortage;
}

/** Adds a catalog item to a record's shortage list. Fails if it's already listed. */
export const add = mutation({
  args: {
    record_kind: shortageKind,
    record_id: v.string(),
    item_id: v.id("catalog_items"),
    quantity: v.number(),
    note: v.string(),
  },
  returns: v.id("shortages"),
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const target = await resolveTarget(ctx, viewer, args.record_kind, args.record_id);
    if (!target.canEdit) fail("אין לך הרשאת עריכה ברשומה הזו");
    const item = await ctx.db.get(args.item_id);
    if (!item) fail("הפריט לא נמצא בקטלוג");
    if (item.category !== target.category) fail("הפריט לא שייך לקטלוג של הרשומה");
    const existing = await ctx.db
      .query("shortages")
      .withIndex("by_record", (q) => q.eq("record_id", args.record_id).eq("status", "active"))
      .collect();
    if (existing.some((s) => s.item_id === args.item_id)) {
      fail("הפריט כבר מופיע ברשימת החוסרים");
    }
    const quantity = clampQuantity(args.quantity);
    const note = args.note.trim().slice(0, 200);
    const id = await ctx.db.insert("shortages", {
      record_kind: args.record_kind,
      record_id: args.record_id,
      record_name: target.name,
      item_id: item._id,
      item_name: item.name,
      quantity,
      note,
      status: "active",
      created_by_name: viewer.member.name,
      created_by_member_id: viewer.member._id,
    });
    await logActivity(ctx, viewer, {
      action: "create",
      record_kind: args.record_kind,
      record_name: target.name,
      item_name: item.name,
      quantity,
      detail: note || "פתיחת חוסר",
    });
    return id;
  },
});

/** Sets an absolute quantity ("עדכן לכמות") or adds to it ("הוסף לכמות הקיימת"). */
export const setQuantity = mutation({
  args: {
    id: v.id("shortages"),
    quantity: v.number(),
    mode: v.optional(v.union(v.literal("set"), v.literal("add"))),
  },
  returns: v.null(),
  handler: async (ctx, { id, quantity, mode }) => {
    const viewer = await requireViewer(ctx);
    const shortage = await editableShortage(ctx, viewer, id);
    const next = clampQuantity(mode === "add" ? shortage.quantity + quantity : quantity);
    if (next === shortage.quantity) return null;
    await ctx.db.patch(id, { quantity: next, updated_by_name: viewer.member.name });
    await logActivity(ctx, viewer, {
      action: "update",
      record_kind: shortage.record_kind,
      record_name: shortage.record_name,
      item_name: shortage.item_name,
      quantity: next,
      detail: `${shortage.quantity} → ${next}`,
    });
    return null;
  },
});

export const complete = mutation({
  args: { id: v.id("shortages") },
  returns: v.id("activity"),
  handler: async (ctx, { id }) => {
    const viewer = await requireViewer(ctx);
    const shortage = await editableShortage(ctx, viewer, id);
    if (shortage.status === "completed") fail("החוסר כבר סומן כהושלם");
    await ctx.db.patch(id, {
      status: "completed",
      completed_at: Date.now(),
      completed_by_name: viewer.member.name,
    });
    return logActivity(ctx, viewer, {
      action: "complete",
      record_kind: shortage.record_kind,
      record_name: shortage.record_name,
      item_name: shortage.item_name,
      quantity: shortage.quantity,
      detail: "הושלם",
    });
  },
});

export const undoComplete = mutation({
  args: { id: v.id("shortages"), activity_id: v.id("activity") },
  returns: v.null(),
  handler: async (ctx, { id, activity_id }) => {
    const viewer = await requireViewer(ctx);
    const shortage = await editableShortage(ctx, viewer, id);
    if (shortage.status !== "completed") return null;
    await ctx.db.patch(id, {
      status: "active",
      completed_at: undefined,
      completed_by_name: undefined,
    });
    if (await ctx.db.get(activity_id)) await ctx.db.delete(activity_id);
    return null;
  },
});

const removedShortage = v.object({
  record_kind: shortageKind,
  record_id: v.string(),
  record_name: v.string(),
  item_id: v.id("catalog_items"),
  item_name: v.string(),
  quantity: v.number(),
  note: v.string(),
  created_by_name: v.string(),
  created_by_member_id: v.optional(v.id("members")),
});

export const remove = mutation({
  args: { id: v.id("shortages") },
  returns: v.object({ activity_id: v.id("activity"), shortage: removedShortage }),
  handler: async (ctx, { id }) => {
    const viewer = await requireViewer(ctx);
    const s = await editableShortage(ctx, viewer, id);
    await ctx.db.delete(id);
    const activity_id = await logActivity(ctx, viewer, {
      action: "delete",
      record_kind: s.record_kind,
      record_name: s.record_name,
      item_name: s.item_name,
      quantity: s.quantity,
      detail: "נמחק מהחוסרים הפעילים",
    });
    return {
      activity_id,
      shortage: {
        record_kind: s.record_kind,
        record_id: s.record_id,
        record_name: s.record_name,
        item_id: s.item_id,
        item_name: s.item_name,
        quantity: s.quantity,
        note: s.note,
        created_by_name: s.created_by_name,
        created_by_member_id: s.created_by_member_id,
      },
    };
  },
});

export const undoRemove = mutation({
  args: { activity_id: v.id("activity"), shortage: removedShortage },
  returns: v.null(),
  handler: async (ctx, { activity_id, shortage }) => {
    const viewer = await requireViewer(ctx);
    const target = await resolveTarget(ctx, viewer, shortage.record_kind, shortage.record_id);
    if (!target.canEdit) fail("אין לך הרשאת עריכה ברשומה הזו");
    const existing = await ctx.db
      .query("shortages")
      .withIndex("by_record", (q) => q.eq("record_id", shortage.record_id).eq("status", "active"))
      .collect();
    if (!existing.some((s) => s.item_id === shortage.item_id)) {
      await ctx.db.insert("shortages", { ...shortage, status: "active" });
    }
    if (await ctx.db.get(activity_id)) await ctx.db.delete(activity_id);
    return null;
  },
});

/** The last few completed shortages of one record or kit. */
export const recentCompleted = query({
  args: { record_kind: shortageKind, record_id: v.string() },
  returns: v.array(
    v.object({
      _id: v.id("shortages"),
      item_name: v.string(),
      quantity: v.number(),
      completed_at: v.optional(v.number()),
      completed_by_name: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, { record_kind, record_id }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return [];
    const target = await resolveTarget(ctx, viewer, record_kind, record_id);
    if (!target.canView) return [];
    const rows = await ctx.db
      .query("shortages")
      .withIndex("by_record", (q) => q.eq("record_id", record_id).eq("status", "completed"))
      .collect();
    return rows
      .sort((a, b) => (b.completed_at ?? 0) - (a.completed_at ?? 0))
      .slice(0, 5)
      .map((s: Doc<"shortages">) => ({
        _id: s._id,
        item_name: s.item_name,
        quantity: s.quantity,
        completed_at: s.completed_at,
        completed_by_name: s.completed_by_name,
      }));
  },
});

export const logExport = mutation({
  args: {
    record_names: v.array(v.string()),
    mode: v.union(v.literal("byRecord"), v.literal("unified")),
  },
  returns: v.null(),
  handler: async (ctx, { record_names, mode }) => {
    const viewer = await requireViewer(ctx);
    await logActivity(ctx, viewer, {
      action: "export",
      record_name: `${record_names.length} רשומות`,
      detail: `${mode === "unified" ? "סה״כ מאוחד" : "לפי רשומה"} · ${record_names.join(", ")}`.slice(
        0,
        500,
      ),
    });
    return null;
  },
});
