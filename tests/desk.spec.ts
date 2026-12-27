import { test, expect, type Page } from "@playwright/test";

function button(p: Page, name: string) {
  return p.getByRole("button", { name, exact: true });
}
async function fits(p: Page) {
  await expect
    .poll(() =>
      p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    )
    .toBeLessThanOrEqual(0);
}
async function submit(p: Page) {
  await button(p, "Submit set").click();
  await button(p, "Confirm").click();
  await expect(p.locator(".big")).toBeVisible();
}
test.beforeEach(async ({ page: p }) => {
  await p.goto("/");
  await expect(p.locator("h1")).toHaveText("Your study desk");
  await p.evaluate(() => document.fonts.ready);
});
test("topic practice, server save, reload and revision", async ({
  page: p,
}) => {
  await p.getByRole("button", { name: /Signals & Systems/ }).click();
  await p.getByLabel("Topic", { exact: true }).selectOption("Sampling theorem");
  await expect(p.locator(".entry")).toHaveCount(4);
  await p.locator(".entry button").first().click();
  await expect(p.locator(".sheet img")).toHaveJSProperty("complete", true);
  await expect
    .poll(() =>
      p
        .locator(".sheet img")
        .evaluate((i) => (i as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(300);
  await button(p, "Enlarge").click();
  await button(p, "Close").click();
  await button(p, "Bookmark question").click();
  await expect(button(p, "Remove bookmark")).toBeVisible();
  await button(p, "Mark for review").click();
  await button(p, "D").click();
  await button(p, "Check answer").click();
  await expect(p.getByText("Accepted answer · D")).toBeVisible();
  await button(p, "Study desk").click();
  await expect(button(p, "Resume")).toBeVisible();
  await p.reload();
  await button(p, "Resume").click();
  await expect(button(p, "D")).toBeDisabled();
  await expect(button(p, "Unflag")).toBeVisible();
  await submit(p);
  await expect(p.locator(".big")).toHaveText("1 / 1 marks");
  await p.locator("summary").click();
  await p.locator("textarea").fill("Check units first");
  await button(p, "Save note").click();
  await expect(button(p, "Saved")).toBeVisible();
  await button(p, "Revision 1").click();
  await expect(p.locator(".note")).toHaveText("Check units first");
  await expect(p.locator(".entry")).toHaveCount(1);
  await button(p, "Performance").click();
  await p.locator(".past").click();
  await p.locator("summary").click();
  await expect(p.locator("textarea")).toHaveValue("Check units first");
});
test("timed mini mock with MCQ, NAT and MSQ", async ({ page: p }) => {
  await button(p, "Start mini mock").click();
  await expect(p.locator(".clock")).toBeVisible();
  await expect(button(p, "Check answer")).toHaveCount(0);
  for (const [i, ans] of ["C", "8", "CD", "B", "6000"].entries()) {
    if (i) await button(p, "Next").click();
    if (Number(ans)) await p.getByLabel("Numerical answer").fill(ans);
    else
      for (const letter of ans)
        await p.locator(".opt").nth("ABCD".indexOf(letter)).click();
  }
  await submit(p);
  await expect(p.locator(".big")).toHaveText("8 / 8 marks");
});
test("complete paper, navigation, calculator and discard", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "Start paper").first().click();
  await expect(p.locator(".palette button")).toHaveCount(65);
  await button(p, "Calculator").click();
  for (const k of ["sqrt", "9", ")", "="])
    await p
      .locator(".calc")
      .getByRole("button", { name: k, exact: true })
      .click();
  await expect(p.locator("output")).toHaveText("3");
  await button(p, "Close calculator").click();
  await p.locator(".palette button").last().click();
  await expect(p.getByText("Question 65 of 65")).toBeVisible();
  await button(p, "Discard session").click();
  await button(p, "Confirm").click();
  await expect(p.locator("h1")).toHaveText("Your study desk");
  await expect(button(p, "Resume")).toHaveCount(0);
});
test("mobile study guide and practice fit the screen", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 800 });
  await fits(p);
  await button(p, "Study topic").click();
  await p.locator("input[type=range]").last().fill("1");
  await expect(p.getByText(/Undersampled/)).toBeVisible();
  await fits(p);
  await button(p, "Topic PYQs").click();
  await fits(p);
  await button(p, "Practice 4").click();
  await expect(p.locator(".sheet img")).toBeVisible();
  await fits(p);
  await button(p, "A").click();
  await submit(p);
  await fits(p);
  await expect(p.locator(".big")).toHaveText("1.67 / 7 marks");
});
test("register from guest, sign out and sign in", async ({ page: p }) => {
  const user = "gate_" + Date.now();
  async function login(action: string) {
    const modal = p.getByRole("dialog");
    await modal.getByLabel("Username").fill(user);
    await modal.getByLabel("Password").fill("test-password");
    await modal.getByRole("button", { name: action }).click();
    await expect(p.locator("h1")).toHaveText("Welcome, " + user);
  }
  await button(p, "Sign in").click();
  await button(p, "Create account").click();
  await login("Create account");
  await button(p, user).first().click();
  await button(p, "Sign out").click();
  await button(p, "Sign in").click();
  await login("Sign in");
});

test("filters, custom timed test and score history", async ({ page: p }) => {
  await button(p, "PYQ bank").click();
  await p.getByLabel("Year", { exact: true }).selectOption("2026");
  await p.getByLabel("Type", { exact: true }).selectOption("MCQ");
  await p.getByLabel("Search questions").fill("Q15");
  await expect(p.locator(".entry")).toHaveCount(1);
  await button(p, "Timed set").click();
  await button(p, "Start timed set").click();
  await expect(p.locator(".clock")).toBeVisible();
  await button(p, "D").click();
  await submit(p);
  await expect(p.locator(".big")).toHaveText("1 / 1 marks");
  await button(p, "Performance").click();
  await expect(p.locator(".past")).toHaveCount(1);
});

test("every question is linked to the right chapter, including its worked example", async ({
  page: p,
}) => {
  const { guide } = await import("../src/guide");
  const { catalog } = await (await p.request.get("/api/state")).json();
  const seen = new Set<string>();
  for (const [i, chapters] of guide.entries()) {
    for (const [name, , , example, topics] of chapters) {
      expect(example.length, name).toBeGreaterThan(50);
      for (const t of topics) {
        expect(
          catalog.some(
            (q: { topic: string; subject: number; year: number }) =>
              q.year && q.subject === i && q.topic === t,
          ),
          t,
        ).toBe(true);
        expect(seen.has(i + t), t).toBe(false);
        seen.add(i + t);
      }
    }
  }
  for (const q of catalog)
    expect(seen.has(q.subject + q.topic), q.topic).toBe(true);
  await button(p, "Study guide").click();
  await p.getByLabel("Subject", { exact: true }).selectOption("Network Theory");
  await p.getByRole("button", { name: /Nodal analysis/ }).click();
  await button(p, "Review concept").click();
  await expect(p.getByText("Worked example")).toBeVisible();
  await p.getByRole("button", { name: /Practice chapter/ }).click();
  await expect(p.locator("h1")).toHaveText("Network theorems");
});
test("15-year library opens each paper, session keys and saved page notes", async ({
  page: p,
}) => {
  await button(p, "15-year archive").click();
  await expect(p.locator(".yearCard")).toHaveCount(15);
  await p.getByRole("button", { name: /2022 .*questions/ }).click();
  await expect(p.locator(".entry")).toHaveCount(65);
  await button(p, "15-year archive").click();
  await p.getByRole("button", { name: /2017 .*pages/ }).click();
  await expect(p.locator("h1")).toContainText("Session 1");
  await p.getByLabel("Archive paper").selectOption("2017-2");
  await button(p, "Next page").click();
  await expect
    .poll(() =>
      p
        .locator(".sheet img")
        .evaluate((e) => (e as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(900);
  await p.getByLabel("Page notes").fill("Check Q2");
  await button(p, "Save notes").click();
  await expect(button(p, "Saved")).toBeVisible();
  await button(p, "View answer key").click();
  await expect(p.getByLabel("Page number")).toHaveValue("31");
  await button(p, "2").click();
  await expect(p.getByLabel("Page notes")).toHaveValue("Check Q2");
  await p.setViewportSize({ width: 375, height: 820 });
  await fits(p);
  await p.getByLabel("Archive paper").selectOption("2014");
  await button(p, "Set 4").click();
  await button(p, "View answer key").click();
  await expect(p.getByLabel("Page number")).toHaveValue("83");
  await fits(p);
  await button(p, "All years").click();
  await fits(p);
});
