/**
 * Desktop row actions on the other admin lists (#6): Members, Training tags,
 * Records. Same behaviour as the Catalog tracer in admin-catalog.spec.ts.
 */
import type { Page } from "@playwright/test";
import { DESKTOP, PHONE, expect, test, uniqueName } from "./fixtures";

type Section = {
  /** Tab label on the admin page. */
  tab: string;
  /** The `backend` fixture method that creates one. */
  create: "createMember" | "createTag" | "createRecord";
  /** Edit form title and its name field. */
  form: string;
  nameField: string;
  /** The type's warning, as the form's own delete shows it. */
  warning: string;
  /** Whether the section has a search box to narrow the list. */
  search: boolean;
};

const SECTIONS: Section[] = [
  {
    tab: "משתמשים",
    create: "createMember",
    form: "עריכת משתמש",
    nameField: "שם מלא",
    warning: "גם תיק הכונן שלו והחוסרים הפעילים בו יימחקו.",
    search: true,
  },
  {
    tab: "הכשרות",
    create: "createTag",
    form: "עריכת הכשרה",
    nameField: "שם",
    warning: "ההכשרה תוסר מכל המשתמשים והרשומות.",
    search: false,
  },
  {
    tab: "רשומות",
    create: "createRecord",
    form: "עריכת רשומה",
    nameField: "שם / מספר",
    warning: "גם החוסרים הפעילים ברשומה יימחקו.",
    search: true,
  },
];

async function openSection(page: Page, s: Section, name: string) {
  await page.goto("/admin");
  await page.getByRole("tab", { name: s.tab }).click();
  if (s.search) await page.getByRole("searchbox", { name: "חיפוש" }).fill(name);
  return page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
}

const editButton = (page: Page, name: string) => page.getByRole("button", { name: `עריכת ${name}` });
const deleteButton = (page: Page, name: string) => page.getByRole("button", { name: `מחיקת ${name}` });

for (const s of SECTIONS) {
  test.describe(`${s.tab}`, () => {
    test.describe("desktop 1280px", () => {
      test.use({ viewport: DESKTOP });

      test("each row shows edit and delete, labelled with the item, and the body opens nothing", async ({ page, backend }) => {
        const name = uniqueName("6");
        await backend[s.create]({ name });
        const row = await openSection(page, s, name);

        await expect(editButton(page, name)).toBeVisible();
        await expect(deleteButton(page, name)).toBeVisible();
        await deleteButton(page, name).hover();
        await expect(page.getByRole("tooltip", { name: `מחיקת ${name}` })).toBeVisible();

        await row.getByText(name, { exact: true }).click();
        await page.waitForTimeout(400);
        await expect(page.getByRole("dialog")).toHaveCount(0);
      });

      test("✏️ opens the item's edit form", async ({ page, backend }) => {
        const name = uniqueName("6");
        await backend[s.create]({ name });
        await openSection(page, s, name);

        await editButton(page, name).click();
        const form = page.getByRole("dialog", { name: s.form });
        await expect(form).toBeVisible();
        await expect(form.getByLabel(s.nameField, { exact: true })).toHaveValue(name);
      });

      test("🗑 asks with the type's warning, and confirming deletes the item", async ({ page, backend }) => {
        const name = uniqueName("6");
        await backend[s.create]({ name });
        const row = await openSection(page, s, name);

        await deleteButton(page, name).click();
        const confirm = page.getByRole("dialog", { name: `למחוק את ${name}?` });
        await expect(confirm).toContainText(s.warning);
        await confirm.getByRole("button", { name: "מחיקה" }).click();

        await expect(page.getByText(/^✓?\s*נמחק$/)).toBeVisible();
        await expect(row).toHaveCount(0);
        await page.reload();
        await expect(await openSection(page, s, name)).toHaveCount(0);
      });

      test("cancelling the delete keeps the item", async ({ page, backend }) => {
        const name = uniqueName("6");
        await backend[s.create]({ name });
        await openSection(page, s, name);

        await deleteButton(page, name).click();
        const confirm = page.getByRole("dialog", { name: `למחוק את ${name}?` });
        await confirm.getByRole("button", { name: "ביטול" }).click();
        await expect(confirm).toHaveCount(0);

        await page.reload();
        await expect(await openSection(page, s, name)).toHaveCount(1);
      });
    });

    test.describe("phone 375px", () => {
      test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

      test("rows have no buttons, and tapping a row opens its form", async ({ page, backend }) => {
        const name = uniqueName("6");
        await backend[s.create]({ name });
        const row = await openSection(page, s, name);

        await expect(row).toHaveCount(1);
        await expect(editButton(page, name)).toHaveCount(0);
        await expect(deleteButton(page, name)).toHaveCount(0);
        await row.getByText(name, { exact: true }).tap();
        const form = page.getByRole("dialog", { name: s.form });
        await expect(form).toBeVisible();
        await expect(form.getByLabel(s.nameField, { exact: true })).toHaveValue(name);
      });
    });
  });
}

test.describe("section in the URL", () => {
  test.use({ viewport: DESKTOP });

  test("?section= opens that admin section, and switching tabs updates the URL", async ({ page }) => {
    await page.goto("/admin?section=records");
    await expect(page.getByRole("tab", { name: "רשומות" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "רשומה חדשה" })).toBeVisible();

    await page.getByRole("tab", { name: "הכשרות" }).click();
    await expect(page).toHaveURL(/[?&]section=tags\b/);
    await page.reload();
    await expect(page.getByRole("tab", { name: "הכשרות" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "הכשרה חדשה" })).toBeVisible();

    await page.goto("/admin?section=nonsense");
    await expect(page.getByRole("tab", { name: "משתמשים" })).toHaveAttribute("aria-selected", "true");
  });
});
