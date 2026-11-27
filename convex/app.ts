import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessRecord,
  fail,
  findMember,
  getViewer,
  logActivity,
  memberIsAdmin,
} from "./lib";

/** Who is signed in, and whether they are on the team yet. */
export const session = query({
  args: {},
  returns: v.union(
    v.object({ status: v.literal("signed_out") }),
    v.object({
      status: v.literal("not_member"),
      email: v.string(),
      can_claim_admin: v.boolean(),
    }),
    v.object({ status: v.literal("member"), linked: v.boolean() }),
  ),
  handler: async (ctx) => {
    const { identity, member } = await findMember(ctx);
    if (!identity) return { status: "signed_out" as const };
    if (member) return { status: "member" as const, linked: !!member.clerk_user_id };
    return {
      status: "not_member" as const,
      email: identity.email ?? "",
      can_claim_admin: !(await hasLinkedAdmin(ctx)),
    };
  },
});

async function hasLinkedAdmin(ctx: Parameters<typeof findMember>[0]) {
  const tags = await ctx.db.query("tags").collect();
  const members = await ctx.db.query("members").collect();
  return members.some((m) => m.clerk_user_id && memberIsAdmin(m, tags));
}

/** Binds the Clerk account to the team member with the same email (first sign-in). */
export const linkAccount = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { identity, member } = await findMember(ctx);
    if (!identity || !member) return null;
    if (member.clerk_user_id !== identity.subject) {
      await ctx.db.patch(member._id, { clerk_user_id: identity.subject });
    }
    return null;
  },
});

/**
 * Bootstrap: while no admin has signed in yet, the first person to sign in can
 * claim admin. They join with every admin tag (creating one if none exists).
 */
export const claimAdmin = mutation({
  args: { name: v.string() },
  returns: v.null(),
  handler: async (ctx, { name }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("נדרשת התחברות");
    if (await hasLinkedAdmin(ctx)) fail("כבר יש מנהל פעיל במערכת — פנו אליו להוספה");
    const email = (identity.email ?? "").toLowerCase();
    let adminTags = (await ctx.db.query("tags").collect()).filter((t) => t.is_admin);
    if (adminTags.length === 0) {
      const id = await ctx.db.insert("tags", {
        name: "מנהל",
        color: "berry",
        is_admin: true,
        is_driver: false,
        sort: 0,
      });
      adminTags = [(await ctx.db.get(id))!];
    }
    const cleanName = name.trim() || identity.name || email;
    const id = await ctx.db.insert("members", {
      name: cleanName,
      email,
      tag_ids: adminTags.map((t) => t._id),
      clerk_user_id: identity.subject,
    });
    const viewer = await getViewer(ctx);
    if (viewer) {
      await logActivity(ctx, viewer, {
        action: "admin",
        record_name: "ניהול משתמשים",
        item_name: cleanName,
        detail: "הצטרפות כמנהל ראשון",
      });
    }
    void id;
    return null;
  },
});

const tagDoc = v.object({
  _id: v.id("tags"),
  _creationTime: v.number(),
  name: v.string(),
  color: v.string(),
  is_admin: v.boolean(),
  is_driver: v.boolean(),
  sort: v.number(),
});

const shortageDoc = v.object({
  _id: v.id("shortages"),
  _creationTime: v.number(),
  record_kind: v.string(),
  record_id: v.string(),
  record_name: v.string(),
  item_id: v.id("catalog_items"),
  item_name: v.string(),
  quantity: v.number(),
  note: v.string(),
  status: v.string(),
  created_by_name: v.string(),
  created_by_member_id: v.optional(v.id("members")),
  updated_by_name: v.optional(v.string()),
  completed_at: v.optional(v.number()),
  completed_by_name: v.optional(v.string()),
  opened_at: v.optional(v.number()),
});

/**
 * Everything the signed-in member is allowed to see, in one reactive query.
 * The team is small (tens of members, a few dozen records), so one snapshot keeps
 * every screen instant and consistent.
 */
export const snapshot = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      me: v.object({
        member_id: v.id("members"),
        name: v.string(),
        email: v.string(),
        tag_ids: v.array(v.id("tags")),
        is_admin: v.boolean(),
        is_driver: v.boolean(),
        driver_file_id: v.union(v.id("driver_files"), v.null()),
      }),
      tags: v.array(tagDoc),
      records: v.array(
        v.object({
          _id: v.id("records"),
          _creationTime: v.number(),
          name: v.string(),
          kind: v.union(v.literal("ambulance"), v.literal("als")),
          station: v.string(),
          tag_ids: v.array(v.id("tags")),
          note: v.string(),
        }),
      ),
      drivers: v.array(
        v.object({
          _id: v.id("driver_files"),
          _creationTime: v.number(),
          member_id: v.id("members"),
          member_name: v.string(),
        }),
      ),
      catalog: v.array(
        v.object({
          _id: v.id("catalog_items"),
          _creationTime: v.number(),
          name: v.string(),
          category: v.union(v.literal("bls"), v.literal("als")),
          unit: v.string(),
          note: v.string(),
          sort: v.number(),
        }),
      ),
      shortages: v.array(shortageDoc),
      members: v.array(
        v.object({
          _id: v.id("members"),
          _creationTime: v.number(),
          name: v.string(),
          email: v.string(),
          tag_ids: v.array(v.id("tags")),
          linked: v.boolean(),
        }),
      ),
    }),
  ),
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const he = (a: string, b: string) => a.localeCompare(b, "he", { numeric: true });

    const tags = [...viewer.tags].sort((a, b) => a.sort - b.sort);
    const records = (await ctx.db.query("records").collect())
      .filter((r) => canAccessRecord(viewer, r))
      .sort((a, b) => he(a.name, b.name));
    const drivers = (await ctx.db.query("driver_files").collect()).sort((a, b) =>
      he(a.member_name, b.member_name),
    );
    const catalog = (await ctx.db.query("catalog_items").collect()).sort(
      (a, b) => a.sort - b.sort,
    );
    const visibleIds = new Set<string>([
      ...records.map((r) => r._id as string),
      ...drivers.map((d) => d._id as string),
    ]);
    const shortages = (
      await ctx.db
        .query("shortages")
        .withIndex("by_status", (q) => q.eq("status", "active"))
        .collect()
    )
      .filter((s) => visibleIds.has(s.record_id))
      .sort((a, b) => b._creationTime - a._creationTime);

    const members = viewer.isAdmin
      ? (await ctx.db.query("members").collect())
          .sort((a, b) => he(a.name, b.name))
          .map((m) => ({
            _id: m._id,
            _creationTime: m._creationTime,
            name: m.name,
            email: m.email,
            tag_ids: m.tag_ids,
            linked: !!m.clerk_user_id,
          }))
      : [];

    const myFile = drivers.find((d) => d.member_id === viewer.member._id) ?? null;
    return {
      me: {
        member_id: viewer.member._id,
        name: viewer.member.name,
        email: viewer.member.email,
        tag_ids: viewer.member.tag_ids,
        is_admin: viewer.isAdmin,
        is_driver: viewer.isDriver,
        driver_file_id: myFile?._id ?? null,
      },
      tags,
      records,
      drivers,
      catalog,
      shortages,
      members,
    };
  },
});
