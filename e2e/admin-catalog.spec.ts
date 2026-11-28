import type { Page } from "@playwright/test";
import { DESKTOP, PHONE, expect, test, uniqueName } from "./fixtures";

const WARNING = "חוסרים קיימים של הפריט יישארו ברשימות עם שמו.";

/** Opens Admin › Catalog and filters the list down to one item. */
async function openCatalog(page: Page, name: string) {
  await page.goto("/admin");
  await page.getByRole("tab", { name: "קטלוג" }).click();
  await page.getByRole("searchbox", { name: "חיפוש" }).fill(name);
  return page.getByRole("listitem").filter({ hasText: name });
}

const editButton = (page: Page, name: string) => page.getByRole("button", { name: `עריכת ${name}` });
const deleteButton = (page: Page, name: string) => page.getByRole("button", { name: `מחיקת ${name}` });

test.describe("desktop 1280px", () => {
  test.use({ viewport: DESKTOP });

  test("each catalog row shows edit and delete, labelled with the item, inside a 64px row", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name, unit: "יחידה" });
    const row = await openCatalog(page, name);

    await expect(editButton(page, name)).toBeVisible();
    await expect(deleteButton(page, name)).toBeVisible();
    await editButton(page, name).hover();
    await expect(page.getByRole("tooltip", { name: `עריכת ${name}` })).toBeVisible();
    expect((await row.boundingBox())!.height).toBe(64);
  });

  test("clicking the row body opens nothing", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name });
    const row = await openCatalog(page, name);

    await row.getByText(name, { exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("✏️ opens the item's edit form", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name });
    await openCatalog(page, name);

    await editButton(page, name).click();
    const form = page.getByRole("dialog", { name: "עריכת פריט" });
    await expect(form).toBeVisible();
    await expect(form.getByLabel("שם הפריט")).toHaveValue(name);
  });

  test("🗑 asks with the catalog warning, and confirming deletes the item", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name });
    const row = await openCatalog(page, name);

    await deleteButton(page, name).click();
    const confirm = page.getByRole("dialog", { name: `למחוק את ${name}?` });
    await expect(confirm).toContainText(WARNING);
    await confirm.getByRole("button", { name: "מחיקה" }).click();

    // The success toast reads "✓ נמחק".
    await expect(page.getByText(/^✓?\s*נמחק$/)).toBeVisible();
    await expect(row).toHaveCount(0);
    await page.reload();
    await expect(await openCatalog(page, name)).toHaveCount(0);
  });

  test("cancelling the delete keeps the item", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name });
    const row = await openCatalog(page, name);

    await deleteButton(page, name).click();
    const confirm = page.getByRole("dialog", { name: `למחוק את ${name}?` });
    await confirm.getByRole("button", { name: "ביטול" }).click();
    await expect(confirm).toHaveCount(0);

    await page.reload();
    await expect(await openCatalog(page, name)).toHaveCount(1);
    await expect(row).toHaveCount(1);
  });
});

test.describe("phone 375px", () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  test("catalog rows have no buttons, and tapping a row opens its form", async ({ page, backend }) => {
    const name = uniqueName("4");
    await backend.createCatalogItem({ name });
    const row = await openCatalog(page, name);

    await expect(row).toHaveCount(1);
    await expect(editButton(page, name)).toHaveCount(0);
    await expect(deleteButton(page, name)).toHaveCount(0);
    await row.getByText(name, { exact: true }).tap();
    await expect(page.getByRole("dialog", { name: "עריכת פריט" })).toBeVisible();
  });
});

test("a mounted catalog row switches behaviour when the window crosses 768px", async ({ page, backend }) => {
  const name = uniqueName("4");
  await backend.createCatalogItem({ name });
  await page.setViewportSize(DESKTOP);
  const row = await openCatalog(page, name);
  await expect(editButton(page, name)).toBeVisible();

  await page.setViewportSize({ width: 767, height: 900 });
  await expect(editButton(page, name)).toHaveCount(0);
  await row.getByText(name, { exact: true }).click();
  await expect(page.getByRole("dialog", { name: "עריכת פריט" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(editButton(page, name)).toBeVisible();
  await row.getByText(name, { exact: true }).click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
