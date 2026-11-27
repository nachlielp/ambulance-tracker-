import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const tagColor = v.union(
  v.literal("berry"),
  v.literal("amber"),
  v.literal("violet"),
  v.literal("sky"),
  v.literal("teal"),
  v.literal("slate"),
);
export const recordKind = v.union(v.literal("ambulance"), v.literal("als"));
export const shortageKind = v.union(
  v.literal("ambulance"),
  v.literal("als"),
  v.literal("driver"),
);
export const catalogCategory = v.union(v.literal("bls"), v.literal("als"));
export const activityAction = v.union(
  v.literal("create"),
  v.literal("update"),
  v.literal("complete"),
  v.literal("delete"),
  v.literal("export"),
  v.literal("admin"),
);

export default defineSchema({
  // Training tags ("הכשרות"). A tag grants access to records that list it;
  // is_admin grants access to everything, is_driver gives the member a personal kit.
  tags: defineTable({
    name: v.string(),
    color: tagColor,
    is_admin: v.boolean(),
    is_driver: v.boolean(),
    sort: v.number(),
  }),

  // Team members. Matched to a Clerk account by email on first sign-in.
  members: defineTable({
    name: v.string(),
    email: v.string(), // lowercase
    tag_ids: v.array(v.id("tags")),
    clerk_user_id: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_clerk_user_id", ["clerk_user_id"]),

  // Ambulances and ALS kits ("רשומות").
  records: defineTable({
    name: v.string(),
    kind: recordKind,
    station: v.string(),
    tag_ids: v.array(v.id("tags")),
    note: v.string(),
  }),

  // Personal responder kits ("תיקי כוננים"), one per member with a driver tag.
  driver_files: defineTable({
    member_id: v.id("members"),
    member_name: v.string(),
  }).index("by_member", ["member_id"]),

  catalog_items: defineTable({
    name: v.string(),
    category: catalogCategory,
    unit: v.string(),
    note: v.string(),
    sort: v.number(),
  }).index("by_category", ["category", "sort"]),

  shortages: defineTable({
    record_kind: shortageKind,
    // Id of a `records` row, or of a `driver_files` row when record_kind = "driver".
    record_id: v.string(),
    record_name: v.string(),
    item_id: v.id("catalog_items"),
    item_name: v.string(),
    quantity: v.number(),
    note: v.string(),
    status: v.union(v.literal("active"), v.literal("completed")),
    created_by_name: v.string(),
    created_by_member_id: v.optional(v.id("members")),
    updated_by_name: v.optional(v.string()),
    completed_at: v.optional(v.number()),
    completed_by_name: v.optional(v.string()),
    /** When the shortage was first reported (imported data); defaults to _creationTime. */
    opened_at: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_record", ["record_id", "status"]),

  activity: defineTable({
    at: v.number(),
    member_name: v.string(),
    action: activityAction,
    record_kind: v.string(),
    record_name: v.string(),
    item_name: v.string(),
    quantity: v.number(),
    detail: v.string(),
  })
    .index("by_at", ["at"])
    .index("by_action_at", ["action", "at"]),
});
