import { v } from "convex/values";
import { query } from "./_generated/server";
import { activityAction } from "./schema";
import { getViewer } from "./lib";

export const list = query({
  args: { action: v.optional(activityAction), limit: v.optional(v.number()) },
  returns: v.array(
    v.object({
      _id: v.id("activity"),
      _creationTime: v.number(),
      at: v.number(),
      member_name: v.string(),
      action: activityAction,
      record_kind: v.string(),
      record_name: v.string(),
      item_name: v.string(),
      quantity: v.number(),
      detail: v.string(),
    }),
  ),
  handler: async (ctx, { action, limit }) => {
    if (!(await getViewer(ctx))) return [];
    const take = Math.min(Math.max(limit ?? 100, 1), 300);
    if (action) {
      return ctx.db
        .query("activity")
        .withIndex("by_action_at", (q) => q.eq("action", action))
        .order("desc")
        .take(take);
    }
    return ctx.db.query("activity").withIndex("by_at").order("desc").take(take);
  },
});
