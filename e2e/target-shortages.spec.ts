import type { Page } from "@playwright/test";
import { DESKTOP, PHONE, expect, test } from "./fixtures";

/**
 * Opens a record page and returns the active shortage row for `itemName`
 * (not its "recently completed" entry, which shows the same name).
 */
async function openTarget(page: Page, recordId: string, itemName: string) {
  await page.goto(`/r/${recordId}`);
  const row = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /חוסרים פעילים/ }) })
    .getByRole("listitem")
    .filter({ hasText: itemName });
  await expect(row).toHaveCount(1);
  return row;
}

/** History's quantity-update entries for one item. The app shows "a → b" as "a ← b" (RTL). */
async function quantityHistory(page: Page, itemName: string) {
  await page.goto("/history");
  await page.getByRole("button", { name: "עדכוני כמות" }).click();
  return page.getByRole("listitem").filter({ hasText: itemName });
}

const plusButton = (page: Page, name: string) => page.getByRole("button", { name: `הגדלת כמות ${name}` });
const minusButton = (page: Page, name: string) => page.getByRole("button", { name: `הקטנת כמות ${name}` });
const quantityField = (page: Page, name: string) => page.getByRole("textbox", { name: `כמות ${name}` });
const doneButton = (page: Page, name: string) => page.getByRole("button", { name: `סימון ${name} כהושלם` });
const deleteButton = (page: Page, name: string) => page.getByRole("button", { name: `מחיקת ${name}` });

/**
 * Waits out the 1s save pause, so the save went out on its own, then reloads:
 * the row's field shows what the database holds. (A reload inside the pause
 * is covered separately, by the `pagehide` save.)
 */
async function expectSavedQuantity(page: Page, name: string, value: string) {
  await page.waitForTimeout(1_500);
  await page.reload();
  await expect(quantityField(page, name)).toHaveValue(value);
}

test.describe("desktop 1280px", () => {
  test.use({ viewport: DESKTOP });

  test("three quick + clicks save once, as one History entry 2 → 5", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
    await openTarget(page, recordId, itemName);

    await plusButton(page, itemName).click();
    await plusButton(page, itemName).click();
    await plusButton(page, itemName).click();
    await expect(quantityField(page, itemName)).toHaveValue("5");
    await expectSavedQuantity(page, itemName, "5");

    const entries = await quantityHistory(page, itemName);
    await expect(entries).toHaveCount(1);
    await expect(entries).toContainText("2 ← 5");
  });

  test("a typed quantity is kept within 1–999", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 3 });
    await openTarget(page, recordId, itemName);

    await quantityField(page, itemName).fill("1500");
    await expect(quantityField(page, itemName)).toHaveValue("999");
    await expect(plusButton(page, itemName)).toBeDisabled();
    await expectSavedQuantity(page, itemName, "999");

    await quantityField(page, itemName).fill("0");
    await expect(quantityField(page, itemName)).toHaveValue("1");
    await expect(minusButton(page, itemName)).toBeDisabled();
    await expectSavedQuantity(page, itemName, "1");
  });

  test("✓ marks the shortage done, and Undo brings it back", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5");
    const row = await openTarget(page, recordId, itemName);

    await doneButton(page, itemName).click();
    await expect(row).toHaveCount(0);
    await expect(page.getByText("סומן כהושלם — תודה על העזרה!")).toBeVisible();
    await page.getByRole("button", { name: "ביטול" }).click();
    await expect(row).toHaveCount(1);
    await page.reload();
    await expect(doneButton(page, itemName)).toBeVisible();
  });

  test("🗑 deletes the shortage, and Undo brings it back", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 4 });
    const row = await openTarget(page, recordId, itemName);

    await deleteButton(page, itemName).click();
    await expect(row).toHaveCount(0);
    await expect(page.getByText("החוסר הוסר מהרשימה")).toBeVisible();
    await page.getByRole("button", { name: "ביטול" }).click();
    await expect(row).toHaveCount(1);
    await page.reload();
    await expect(quantityField(page, itemName)).toHaveValue("4");
  });

  test("the row keeps its note, opener and 64px height, labels each button, and its body opens nothing", async ({
    page,
    backend,
  }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { note: "דחוף" });
    const row = await openTarget(page, recordId, itemName);

    await expect(row).toContainText("דחוף");
    expect((await row.boundingBox())!.height).toBe(64);
    for (const button of [minusButton, plusButton, doneButton, deleteButton]) {
      await expect(button(page, itemName)).toBeVisible();
    }
    await deleteButton(page, itemName).hover();
    await expect(page.getByRole("tooltip", { name: `מחיקת ${itemName}` })).toBeVisible();

    await row.getByText(itemName, { exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("every row button is reachable with Tab and works with the keyboard", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
    await openTarget(page, recordId, itemName);

    await plusButton(page, itemName).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(quantityField(page, itemName)).toHaveValue("4");
    // Tab order runs −, field, +, ✓, 🗑 (the stepper is laid out left to right).
    await page.keyboard.press("Tab");
    await expect(doneButton(page, itemName)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(deleteButton(page, itemName)).toBeFocused();
    await expectSavedQuantity(page, itemName, "4");
  });

  test("a teammate's change shows when nothing is pending, and never overwrites a pending edit", async ({
    page,
    backend,
  }) => {
    const { recordId, itemName, shortageId } = await backend.createRecordWithShortage("5", { quantity: 2 });
    await openTarget(page, recordId, itemName);

    await backend.setShortageQuantity(shortageId, 7);
    await expect(quantityField(page, itemName)).toHaveValue("7");

    await plusButton(page, itemName).click();
    await backend.setShortageQuantity(shortageId, 20);
    await page.waitForTimeout(300);
    await expect(quantityField(page, itemName)).toHaveValue("8");
    await expectSavedQuantity(page, itemName, "8");
  });

  test("a change still inside the pause is saved when leaving the page", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
    await openTarget(page, recordId, itemName);

    await plusButton(page, itemName).click();
    await page.getByRole("link", { name: "היסטוריה" }).first().click();
    await page.getByRole("button", { name: "עדכוני כמות" }).click();
    const entries = page.getByRole("listitem").filter({ hasText: itemName });
    await expect(entries).toHaveCount(1);
    await expect(entries).toContainText("2 ← 3");
  });

  test("a change still inside the pause is saved when the tab reloads", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
    await openTarget(page, recordId, itemName);

    await plusButton(page, itemName).click();
    await page.reload();
    await expect(quantityField(page, itemName)).toHaveValue("3");
  });

  test("a pending change to a shortage a teammate deleted is dropped without an error", async ({
    page,
    backend,
  }) => {
    const { recordId, itemName, shortageId } = await backend.createRecordWithShortage("5", { quantity: 2 });
    const row = await openTarget(page, recordId, itemName);

    // Watch from before the delete: a toast would only show for a few seconds.
    const errorShown = page
      .getByText("החוסר כבר לא קיים")
      .waitFor({ timeout: 4_000 })
      .then(() => true, () => false);
    await backend.snapshot(); // warms the fixture's client, so the delete is one round trip
    const clicked = Date.now();
    await plusButton(page, itemName).click();
    await backend.removeShortage(shortageId);
    expect(Date.now() - clicked, "the delete must land inside the 1s save pause").toBeLessThan(900);
    await expect(row).toHaveCount(0);
    await page.getByRole("link", { name: "היסטוריה" }).first().click();
    expect(await errorShown).toBe(false);
  });

  test("clearing the typed field saves nothing, and leaving it shows the quantity again", async ({
    page,
    backend,
  }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 3 });
    await openTarget(page, recordId, itemName);

    await quantityField(page, itemName).fill("");
    await expect(quantityField(page, itemName)).toHaveValue("");
    await page.waitForTimeout(1_500);
    await expect(quantityField(page, itemName)).toHaveValue("");
    await quantityField(page, itemName).blur();
    await expect(quantityField(page, itemName)).toHaveValue("3");
    await page.reload();
    await expect(quantityField(page, itemName)).toHaveValue("3");
    await expect(await quantityHistory(page, itemName)).toHaveCount(0);
  });

  test("opening Add shortage with a mouse focuses the search", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5");
    await openTarget(page, recordId, itemName);

    await page.getByRole("button", { name: "הוספת חוסר" }).click();
    await expect(page.getByRole("searchbox", { name: "חיפוש פריט" })).toBeFocused();
  });

  test("a target the viewer can't edit has no row buttons", async ({ page, backend }) => {
    const kit = await backend.readOnlyKitWithShortage();
    test.skip(!kit, "no other member's driver kit with shortages on the dev deployment");
    const row = await openTarget(page, kit!.id, kit!.itemName);

    await expect(row.getByRole("button")).toHaveCount(0);
    await expect(row.getByRole("textbox")).toHaveCount(0);
    await row.getByText(kit!.itemName, { exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("phone 375px", () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  test("rows show only ✓, and tapping a row opens its sheet with quantity, done and delete", async ({
    page,
    backend,
  }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
    const row = await openTarget(page, recordId, itemName);

    await expect(doneButton(page, itemName)).toBeVisible();
    await expect(plusButton(page, itemName)).toHaveCount(0);
    await expect(quantityField(page, itemName)).toHaveCount(0);
    await expect(deleteButton(page, itemName)).toHaveCount(0);

    await row.getByText(itemName, { exact: true }).tap();
    const sheet = page.getByRole("dialog", { name: itemName });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("textbox", { name: "כמות" })).toHaveValue("2");
    await expect(sheet.getByRole("button", { name: "הושלם" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "מחיקה" })).toBeVisible();
  });

  test("the row ✓ marks done with Undo", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5");
    const row = await openTarget(page, recordId, itemName);

    await doneButton(page, itemName).tap();
    await expect(row).toHaveCount(0);
    await page.getByRole("button", { name: "ביטול" }).tap();
    await expect(row).toHaveCount(1);
  });

  test("a target the viewer can't edit has no row buttons", async ({ page, backend }) => {
    const kit = await backend.readOnlyKitWithShortage();
    test.skip(!kit, "no other member's driver kit with shortages on the dev deployment");
    const row = await openTarget(page, kit!.id, kit!.itemName);

    await expect(row.getByRole("button")).toHaveCount(0);
  });
});

test.describe("tablet 1024px with touch", () => {
  test.use({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });

  test("rows get the desktop buttons, and Add shortage doesn't pop up the keyboard", async ({ page, backend }) => {
    const { recordId, itemName } = await backend.createRecordWithShortage("5");
    await openTarget(page, recordId, itemName);

    await expect(plusButton(page, itemName)).toBeVisible();
    await expect(deleteButton(page, itemName)).toBeVisible();
    await page.getByRole("button", { name: "הוספת חוסר" }).tap();
    const search = page.getByRole("searchbox", { name: "חיפוש פריט" });
    await expect(search).toBeVisible();
    await page.waitForTimeout(400);
    await expect(search).not.toBeFocused();
  });
});

test("a mounted shortage row switches behaviour when the window crosses 768px", async ({ page, backend }) => {
  const { recordId, itemName } = await backend.createRecordWithShortage("5", { quantity: 2 });
  await page.setViewportSize(DESKTOP);
  const row = await openTarget(page, recordId, itemName);
  await expect(plusButton(page, itemName)).toBeVisible();

  await page.setViewportSize({ width: 767, height: 900 });
  await expect(plusButton(page, itemName)).toHaveCount(0);
  await expect(deleteButton(page, itemName)).toHaveCount(0);
  await expect(doneButton(page, itemName)).toBeVisible();
  await row.getByText(itemName, { exact: true }).click();
  await expect(page.getByRole("dialog", { name: itemName })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(plusButton(page, itemName)).toBeVisible();
  await expect(deleteButton(page, itemName)).toBeVisible();
  await row.getByText(itemName, { exact: true }).click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
