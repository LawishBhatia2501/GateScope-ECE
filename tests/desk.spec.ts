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
test.beforeEach(async ({ page: p }, testInfo) => {
  if (testInfo.title.startsWith("Entry")) return;
  const result = await p.request.post("/api/account", {
    headers: { "X-GateScope": "1" },
    data: {
      action: "register",
      name: "gate_" + Date.now(),
      password: "test-password",
    },
  });
  expect(result.ok()).toBeTruthy();
  await p.goto("/");
  await expect(p.locator("h1")).toContainText("Welcome, gate_");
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
async function begin(p: Page) {
  await button(p, "Start paper").first().click();
  await button(p, "Next").click();
  await expect(button(p, "I am ready to begin")).toBeDisabled();
  await p.getByRole("checkbox").check();
  await button(p, "I am ready to begin").click();
  await expect(p.locator(".sectrow")).toContainText("Time Left");
}
test("complete paper, navigation, calculator and discard", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await begin(p);
  await expect(p.locator(".questionGrid button")).toHaveCount(10);
  await button(p, "EC Electronics and Communication Engineering").click();
  await expect(p.locator(".questionGrid button")).toHaveCount(55);
  await button(p, "Calculator").click();
  for (const k of ["sqrt", "9", ")", "="])
    await p
      .locator(".calc")
      .getByRole("button", { name: k, exact: true })
      .click();
  await expect(p.locator("output")).toHaveText("3");
  await button(p, "Close calculator").click();
  await p.locator(".questionGrid button").last().click();
  await expect(p.getByText("Question No. 55")).toBeVisible();
  await button(p, "Exam options").click();
  await button(p, "Discard session").click();
  await button(p, "Confirm discard").click();
  await expect(p.locator("h1")).toContainText("Welcome, gate_");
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
test("Entry requires a choice and supports Gmail as a local account name", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.locator("h1")).toHaveText("Sign in to GateScope");
  await p.setViewportSize({ width: 375, height: 800 });
  await fits(p);
  const name = "gate" + Date.now();
  async function login(action: string) {
    await p.getByLabel("Gmail address or username").fill(name + "@gmail.com");
    await p.getByLabel("GateScope password").fill("test-password");
    await button(p, action).click();
    await expect(p.locator("h1")).toHaveText("Welcome, " + name);
  }
  await button(p, "Create account").click();
  await login("Create account");
  await button(p, "Start mini mock").click();
  await button(p, "Study desk").click();
  await button(p, name).first().click();
  await button(p, "Sign out").click();
  await expect(button(p, "Continue as guest")).toBeVisible();
  await login("Sign in");
  await expect(button(p, "Resume")).toBeVisible();
});

test("Entry guest answers never persist and can be graded and retaken", async ({
  page: p,
}) => {
  const posts: string[] = [];
  p.on("request", (req) => {
    if (req.method() === "POST") posts.push(new URL(req.url()).pathname);
  });
  await p.goto("/");
  await button(p, "Continue as guest").click();
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  await p.getByLabel(/A. is$/).check();
  await button(p, "Save & Next").click();
  await button(p, "Exam options").click();
  await button(p, "Study desk").click();
  await button(p, "Resume").click();
  await expect(button(p, "Question 1, Answered")).toBeVisible();
  await button(p, "Submit").click();
  await button(p, "Confirm submission").click();
  await expect(p.locator(".big")).toHaveText("1 / 100 marks");
  await button(p, "Retake paper").click();
  await expect(p.locator("h1")).toHaveText("Instructions");
  expect(posts).toEqual(["/api/guest/grade"]);
  expect(
    await p.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  expect(await p.context().cookies()).toEqual([]);
  await p.reload();
  await button(p, "Continue as guest").click();
  await expect(p.locator("h1")).toHaveText("Your study desk");
  await expect(button(p, "Resume")).toHaveCount(0);
  await button(p, "Leave guest").click();
  await button(p, "Leave and sign in").click();
  await expect(button(p, "Continue as guest")).toBeVisible();
});

test("unfinished tests restart cleanly and can switch to a different paper", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  await p.getByLabel(/A. is$/).check();
  await button(p, "Mark for Review & Next").click();
  await button(p, "Exam options").click();
  await button(p, "Study desk").click();
  const state = async () =>
    (await (await p.request.get("/api/state?compact=true")).json()).active;
  const old = await state();
  const dialog = p.getByRole("dialog");
  await button(p, "Start over").click();
  await dialog.getByText("Start over", { exact: true }).click();
  expect(await state()).toEqual(old);
  const confirm = async () => {
    await button(p, "Next").click();
    await p.getByRole("checkbox").check();
    await button(p, "I am ready to begin").click();
    await expect(p.getByText("Question No. 1")).toBeVisible();
  };
  await confirm();
  const fresh = await state();
  expect(fresh.token).not.toBe(old.token);
  expect(fresh.answers).toEqual({});
  expect(fresh.flags).toEqual([]);
  expect(fresh.end).toBeGreaterThan(old.end);
  await button(p, "Exam options").click();
  await button(p, "Study desk").click();
  await button(p, "Mock tests").click();
  await button(p, "Start paper").first().click();
  await dialog.getByText("Discard & switch").click();
  await confirm();
  expect((await state()).paper).toBe("mock-02");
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
    if (!q.legacy && q.year)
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

test("CBT preserves saved responses and flags through reload and grades marked answers", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await expect(button(p, "Start paper")).toHaveCount(10);
  await begin(p);
  await button(p, "Question Paper").click();
  await expect(p.locator(".paperPreview>div")).toHaveCount(65);
  await button(p, "Close").click();
  await p.getByLabel(/A. is$/).check();
  await button(p, "Mark for Review & Next").click();
  await expect(
    button(p, "Question 1, Answered & Marked for Review"),
  ).toBeVisible();
  await button(p, "Mark for Review & Next").click();
  await expect(button(p, "Question 2, Marked for Review")).toBeVisible();
  await p.reload();
  await button(p, "Resume").click();
  await button(p, "Question 1, Answered & Marked for Review").click();
  await expect(p.getByLabel(/A. is$/)).toBeChecked();
  await button(p, "Clear Response").click();
  await expect(p.getByLabel(/A. is$/)).not.toBeChecked();
  await button(p, "Question 2, Marked for Review").click();
  await expect(p.getByText("Question No. 2")).toBeVisible();
  await button(p, "Submit").click();
  await expect(p.getByRole("dialog")).toContainText("1 of 65 responses saved");
  await button(p, "Confirm submission").click();
  await expect(p.locator(".big")).toHaveText("1 / 100 marks");
  await expect(p.getByText(/Topics to revisit/)).toBeVisible();
  await button(p, "Flagged 2").click();
  await expect(p.locator("summary:visible")).toHaveCount(2);
  await expect(p.locator("summary:visible .qTime")).toHaveCount(2);
  await button(p, "Correct 1").click();
  await expect(p.locator("summary:visible")).toHaveCount(1);
  await button(p, "Mock tests").click();
  await expect(p.getByText("Last 1 · Best 1 / 100 · 1 attempt")).toBeVisible();
  await button(p, "Last report").click();
  await expect(p.locator("summary:visible")).toHaveCount(65);
  await button(p, "Flagged 2").click();
  await button(p, "Practice selection (2)").click();
  await expect(p.getByText("Question 1 of 2")).toBeVisible();
});
test("earlier archive CBT renders paper images on mobile", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await button(p, "Menu").click();
  await button(p, "Mock tests").click();
  await button(p, "2012–2021").click();
  await expect(button(p, "Start paper")).toHaveCount(21);
  await begin(p);
  await fits(p);
  await expect
    .poll(() =>
      p
        .locator(".sheet img")
        .evaluate((e) => (e as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(300);
  await button(p, "Toggle question palette").click();
  await button(p, "Question 6, Not Visited").click();
  await expect(p.getByText(/Question No. 6/)).toBeVisible();
  await fits(p);
});

test("numerical keypad, MSQ and timeout use the last saved answers", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  await button(p, "EC Electronics and Communication Engineering").click();
  const keypad = p.locator(".natpad");
  await keypad.getByRole("button", { name: "1", exact: true }).click();
  await keypad.getByRole("button", { name: "2", exact: true }).click();
  await expect(p.getByLabel("Numerical answer")).toHaveValue("12");
  await button(p, "Save & Next").click();
  await expect(button(p, "Question 1, Answered")).toBeVisible();
  await button(p, "Question 8, Not Visited").click();
  const options = p.locator(".examOptions input[type=checkbox]");
  await options.nth(0).check();
  await options.nth(3).check();
  await button(p, "Save & Next").click();
  await expect(button(p, "Question 8, Answered")).toBeVisible();
  await p.clock.setFixedTime(new Date(Date.now() + 181 * 60 * 1000));
  await expect(p.locator(".big")).toHaveText("2 / 100 marks");
});

test("2015 questions decode in a web browser without the printed key", async ({
  page: p,
}) => {
  for (const session of [1, 2, 3]) {
    const width = await p.evaluate(async (session) => {
      const img = new Image();
      img.src = "/api/item/2015-" + session + "/11";
      await img.decode();
      return img.naturalWidth;
    }, session);
    expect(width).toBeGreaterThan(200);
  }
});

test("Entry stays private during slow account lookup and supports immediate guest access", async ({
  page: p,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await p.route("**/api/state?compact=true", async (route) => {
    await gate;
    await route.continue();
  });
  await p.goto("/", { waitUntil: "domcontentloaded" });
  try {
    await expect(button(p, "Continue as guest")).toBeVisible();
    await expect(button(p, "Study topic")).toHaveCount(0);
    await button(p, "Continue as guest").click();
    await button(p, "Study topic").click();
    await expect(p.getByText(/Worked example/).first()).toBeVisible();
  } finally {
    release();
  }
});
test("a blocked save never blocks navigation or drops later answers", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const writes: string[] = [];
  await p.route("**/api/update", async (route) => {
    writes.push(route.request().postDataJSON().action);
    if (writes.length === 1) await gate;
    await route.continue();
  });
  try {
    await p.getByLabel(/A. is$/).check();
    await button(p, "Save & Next").click();
    await expect(p.getByText("Question No. 2")).toBeVisible();
    await button(p, "Mark for Review & Next").click();
    await button(p, "EC Electronics and Communication Engineering").click();
    await p.getByLabel("Numerical answer").fill("12");
    await button(p, "Save & Next").click();
    await expect(button(p, "Question 1, Answered")).toBeVisible();
    await button(p, "Submit").click();
    await expect(p.getByRole("dialog")).toContainText(
      "2 of 65 responses saved",
    );
    await button(p, "Confirm submission").click();
    expect(writes).toEqual(["save"]);
  } finally {
    release();
  }
  await expect(p.locator(".big")).toHaveText("2 / 100 marks");
  await expect(button(p, "Flagged 1")).toBeVisible();
  expect(writes).toEqual(["save", "save", "submit"]);
});
test("a lost acknowledgement retries safely without overwriting the next draft", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  await p.route(
    "**/api/update",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await p.getByLabel(/A. is$/).check();
  await button(p, "Save & Next").click();
  await p.locator(".examOptions input").first().check();
  await expect(p.locator(".examFoot")).toContainText("Unsaved response");
  await expect
    .poll(async () =>
      p.evaluate(
        () =>
          Object.keys(sessionStorage).filter((k) =>
            k.startsWith("gatescope:sync:"),
          ).length,
      ),
    )
    .toBe(0);
  await expect(p.locator(".examOptions input").first()).toBeChecked();
  await button(p, "Question 1, Answered").click();
  await expect(p.getByLabel(/A. is$/)).toBeChecked();
});
test("the study desk offers a short retry set without skipped questions", async ({
  page: p,
}) => {
  await button(p, "Start mini mock").click();
  await p.locator(".opt").first().click();
  await submit(p);
  await button(p, "Study desk").click();
  await button(p, "Retry 1 question").click();
  await expect(p.getByText("Question 1 of 1")).toBeVisible();
});
test("save and submit includes the last edited response", async ({
  page: p,
}) => {
  await button(p, "Mock tests").click();
  await button(p, "10 original mocks").click();
  await begin(p);
  await p.getByLabel(/A. is$/).check();
  await button(p, "Submit").click();
  await button(p, "Save and submit").click();
  await expect(p.locator(".big")).toHaveText("1 / 100 marks");
});

test("earlier EC results count towards accuracy and revision only links existing chapters", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (error) => errors.push(error.message));
  await button(p, "Mock tests").click();
  await button(p, "2012–2021").click();
  await begin(p);
  await button(p, "EC Electronics and Communication Engineering").click();
  await p.locator(".examOptions input").first().check();
  await button(p, "Submit").click();
  await button(p, "Save and submit").click();
  await expect(p.locator(".big")).toBeVisible();
  await button(p, "Performance").click();
  const earlier = button(p, "Earlier EC papers");
  await expect(earlier.locator("..")).toContainText("100% · 1 tried");
  await earlier.click();
  await expect(p.locator(".yearCard")).toHaveCount(15);
  await p.getByRole("button", { name: /^Revision \d+/ }).click();
  const topic = p.getByLabel("Topic", { exact: true });
  for (const name of ["General Aptitude", "EC paper"]) {
    await topic.selectOption(name);
    await expect(button(p, "Review concept")).toHaveCount(0);
    await expect(p.locator(".entry").first()).toBeVisible();
  }
  await p.locator(".entry button").first().click();
  await expect(p.locator(".sheet img")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Entry fits laptop windows and phones during sign-in, registration and errors", async ({
  page: p,
}) => {
  await p.route("**/api/account", (route) =>
    route.fulfill({
      status: 401,
      json: { detail: "Invalid username or password." },
    }),
  );
  await p.goto("/");
  const guest = button(p, "Continue as guest");
  await expect(guest).toBeVisible();
  await p.evaluate(() => document.fonts.ready);
  async function checkWindows() {
    for (const [width, height] of [
      [1440, 900],
      [1366, 768],
      [1366, 640],
      [1280, 560],
      [1024, 500],
      [800, 600],
      [375, 667],
      [360, 600],
    ]) {
      await p.setViewportSize({ width, height });
      const fits = await p.evaluate(() => {
        const root = document.documentElement;
        const card = document.querySelector(".entryCard")!;
        return (
          root.scrollHeight <= innerHeight &&
          root.scrollWidth <= innerWidth &&
          card.scrollHeight <= card.clientHeight &&
          card.scrollWidth <= card.clientWidth
        );
      });
      expect(fits, "Full form should fit at " + width + " × " + height).toBe(
        true,
      );
      await expect(guest).toBeInViewport({ ratio: 1 });
    }
  }
  await checkWindows();
  await button(p, "Create account").click();
  await checkWindows();
  await button(p, "Sign in").click();
  await p.getByLabel("Gmail address or username").fill("learner");
  await p.getByLabel("GateScope password").fill("test-password");
  await button(p, "Sign in").click();
  await expect(p.getByRole("alert")).toContainText(
    "Invalid username or password.",
  );
  await checkWindows();
});

test("Entry retries Google loading, resizes the provider button and submits the credential", async ({
  page: p,
}) => {
  const clientId = "123-example.apps.googleusercontent.com";
  let signedIn = false;
  await p.route("**/api/state?compact=true", async (route) => {
    const profile = await route.fetch();
    await route.fulfill({
      json: {
        ...(await profile.json()),
        googleClientId: clientId,
        name: signedIn ? "Test learner" : null,
      },
    });
  });
  let blocked = true;
  await p.route("https://accounts.google.com/gsi/client", async (route) => {
    if (blocked) return route.abort();
    // Simulate only the provider in Chromium. Server token checks run separately.
    await route.fulfill({
      contentType: "application/javascript",
      body: `
      window.google={accounts:{id:{
        initialize(options){this.options=options},
        renderButton(parent,{width}){
          const button=document.createElement("button");
          button.dataset.client=this.options.client_id;
          button.textContent="Continue with Google";
          button.style.cssText="height:40px;width:"+width+"px";
          button.onclick=()=>this.options.callback({credential:"test-id-token"});
          parent.append(button);
        }
      }}};
    `,
    });
  });
  await p.route("**/api/account", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      action: "google",
      credential: "test-id-token",
    });
    expect(route.request().headers()["x-gatescope"]).toBe("1");
    signedIn = true;
    await route.fulfill({ json: { ok: true } });
  });
  await p.goto("/");
  await expect(button(p, "Continue as guest")).toBeEnabled();
  await expect(button(p, "Sign in")).toBeEnabled();
  await expect(button(p, "Retry")).toBeVisible();
  blocked = false;
  await button(p, "Retry").click();
  const google = button(p, "Continue with Google");
  await expect(google).toHaveAttribute("data-client", clientId);
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1366, 640],
    [1280, 560],
    [1024, 480],
    [375, 667],
  ]) {
    await p.setViewportSize({ width, height });
    await expect
      .poll(() =>
        google.evaluate(
          (el) => el.clientWidth === el.parentElement!.clientWidth,
        ),
      )
      .toBe(true);
    await expect(button(p, "Continue as guest")).toBeInViewport({ ratio: 1 });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      ),
    ).toBe(0);
  }
  await google.click();
  await expect(p.locator("h1")).toHaveText("Welcome, Test learner");
});
