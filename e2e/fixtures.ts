import { test as base, expect, type Page } from "@playwright/test";
import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { ConvexHttpClient } from "convex/browser";
import { anyApi, type FunctionReference } from "convex/server";

type Mutation = FunctionReference<"mutation">;

/** Unique fixture name, so parallel worktrees sharing the dev database never collide. */
export const uniqueName = (ticket: string) => `e2e-${ticket}-${Math.random().toString(36).slice(2, 8)}`;

export const DESKTOP = { width: 1280, height: 900 };
export const PHONE = { width: 375, height: 812 };

/**
 * Creates fixtures straight through the Convex API as the signed-in test
 * account and deletes whatever is left when the test ends, pass or fail.
 * Assertions still go through the UI.
 */
export class Backend {
  private cleanups: (() => Promise<unknown>)[] = [];
  constructor(private page: Page) {}

  private cached?: { client: ConvexHttpClient; at: number };

  private async client() {
    // Clerk's Convex tokens live 60s; one is reused for 30s, so a call takes one round trip.
    if (this.cached && Date.now() - this.cached.at < 30_000) return this.cached.client;
    if (!this.page.url().startsWith("http")) await this.page.goto("/");
    await this.page.waitForFunction(() => window.Clerk?.session);
    const token = await this.page.evaluate(() => window.Clerk.session!.getToken({ template: "convex" }));
    const client = new ConvexHttpClient(process.env.VITE_CONVEX_URL!);
    client.setAuth(token!);
    this.cached = { client, at: Date.now() };
    return client;
  }

  /** Saves a row through `save`, and deletes it with `remove` when the test ends. */
  private async create(save: Mutation, args: Record<string, unknown>, remove: Mutation) {
    const id: string = await (await this.client()).mutation(save, args);
    // The delete mutations are no-ops when the test already deleted the row.
    this.cleanups.push(async () => (await this.client()).mutation(remove, { id }));
    return id;
  }

  createCatalogItem(fields: { name: string; category?: "bls" | "als"; unit?: string; note?: string }) {
    return this.create(
      anyApi.admin.saveCatalogItem,
      { category: "bls", unit: "", note: "", ...fields },
      anyApi.admin.deleteCatalogItem,
    );
  }

  createMember(fields: { name: string; email?: string; tag_ids?: string[] }) {
    return this.create(
      anyApi.admin.saveMember,
      { email: `${fields.name}@e2e.invalid`, tag_ids: [], ...fields },
      anyApi.admin.deleteMember,
    );
  }

  createTag(fields: { name: string; color?: string; is_admin?: boolean; is_driver?: boolean }) {
    return this.create(
      anyApi.admin.saveTag,
      { color: "sky", is_admin: false, is_driver: false, ...fields },
      anyApi.admin.deleteTag,
    );
  }

  /** deleteRecord also deletes the record's active shortages. */
  createRecord(fields: { name: string; kind?: "ambulance" | "als"; station?: string }) {
    return this.create(
      anyApi.admin.saveRecord,
      { kind: "ambulance", station: "", tag_ids: [], note: "", ...fields },
      anyApi.admin.deleteRecord,
    );
  }

  /**
   * A record (ambulance) holding one active shortage of a new BLS catalog item.
   * Returns the record id and the item's name, which is unique per test.
   */
  async createRecordWithShortage(ticket: string, { quantity = 1, note = "" } = {}) {
    const itemName = uniqueName(ticket);
    const recordName = uniqueName(ticket);
    const item_id = await this.createCatalogItem({ name: itemName });
    const record_id = await this.createRecord({ name: recordName });
    const shortageId: string = await (await this.client()).mutation(anyApi.shortages.add, {
      record_kind: "ambulance",
      record_id,
      item_id,
      quantity,
      note,
    });
    return { recordId: record_id, recordName, itemName, shortageId };
  }

  /** A teammate's quantity change, made outside the page under test. */
  async setShortageQuantity(id: string, quantity: number) {
    await (await this.client()).mutation(anyApi.shortages.setQuantity, { id, quantity, mode: "set" });
  }

  /** A teammate deleting the shortage, outside the page under test. */
  async removeShortage(id: string) {
    await (await this.client()).mutation(anyApi.shortages.remove, { id });
  }

  /** The signed-in account's data snapshot, as the app sees it. */
  async snapshot() {
    return (await this.client()).query(anyApi.app.snapshot, {});
  }

  /**
   * Another member's driver kit that has an active shortage: the one target
   * the test account (an admin) can view but not edit. Shortages there can
   * only be added by the kit's owner, so this reads existing dev data and
   * returns null if there is none.
   */
  async readOnlyKitWithShortage(): Promise<{ id: string; itemName: string } | null> {
    const snap = await this.snapshot();
    if (!snap) return null;
    for (const kit of snap.drivers) {
      if (kit.member_id === snap.me.member_id) continue;
      const shortage = snap.shortages.find((s: { record_id: string }) => s.record_id === kit._id);
      if (shortage) return { id: kit._id, itemName: shortage.item_name };
    }
    return null;
  }

  async cleanup() {
    for (const fn of this.cleanups.reverse()) await fn().catch((e) => console.warn("e2e cleanup failed:", e));
  }
}

export const test = base.extend<{ backend: Backend }>({
  page: async ({ page }, provide) => {
    await setupClerkTestingToken({ page });
    await provide(page);
  },
  backend: async ({ page }, provide) => {
    const backend = new Backend(page);
    await provide(backend);
    await backend.cleanup();
  },
});

export { expect };
