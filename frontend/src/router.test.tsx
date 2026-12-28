import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { createAppRouter } from "./router";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        name: "Ada",
        email: "ada@example.org",
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      }),
    ),
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function visit(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createAppRouter(history)} />
    </QueryClientProvider>,
  );
  return history;
}
it("navigates between sections in the same shell", async () => {
  const user = userEvent.setup();
  const history = visit("/");
  const nav = await screen.findByRole("navigation");
  for (const [name, path] of [
    ["Packages", "/packages"],
    ["Compare", "/compare"],
    ["My Projects", "/projects"],
    ["Watchlist", "/watchlist"],
    ["Profile", "/profile"],
    ["Dashboard", "/"],
  ]) {
    const link = within(nav).getByRole("link", { name });
    await user.click(link);
    await screen.findByRole("heading", { name });
    expect(history.location.pathname).toBe(path);
    expect(screen.getAllByRole("link", { current: "page" })).toHaveLength(1);
    expect(link.getAttribute("aria-current")).toBe("page");
  }
});
it.each([
  ["/packages/%40tanstack%2Freact-query", "Package Details", "Packages"],
  ["/projects/42", "Project Details", "My Projects"],
])("opens %s directly", async (path, title, parent) => {
  visit(path);
  await screen.findByRole("heading", { name: title });
  expect(
    within(screen.getByRole("navigation")).getByRole("link", {
      name: parent,
      current: "page",
    }),
  ).toBeTruthy();
});
it("returns home from a missing page", async () => {
  visit("/missing");
  await screen.findByRole("heading", { name: /404/ });
  await userEvent.click(
    screen.getByRole("link", { name: "Back to Dashboard" }),
  );
  await screen.findByRole("heading", { name: "Dashboard" });
});

it("opens Profile from the header and returns home via the logo", async () => {
  const user = userEvent.setup();
  visit("/packages");
  const header = await screen.findByRole("banner");
  await user.click(
    await within(header).findByRole("link", { name: "Profile" }),
  );
  await screen.findByRole("heading", { name: "Profile" });
  await user.click(screen.getByRole("link", { name: "Dev Radar" }));
  await screen.findByRole("heading", { name: "Dashboard" });
});

it("accepts a package name in the search field", async () => {
  visit("/");
  const search = await screen.findByRole<HTMLInputElement>("searchbox", {
    name: "Search packages",
  });
  await userEvent.type(search, "@tanstack/react-query");
  expect(search.value).toBe("@tanstack/react-query");
});

it.each(["/packages/react/extra", "/profile/unknown", "/projects/42/missing"])(
  "clears navigation on %s",
  async (path) => {
    visit(path);
    await screen.findByRole("heading", { name: /404/ });
    expect(within(screen.getByRole("banner")).getByText("404")).toBeTruthy();
    expect(screen.queryAllByRole("link", { current: "page" })).toHaveLength(0);
    await userEvent.click(
      screen.getByRole("link", { name: "Back to Dashboard" }),
    );
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(screen.getByRole("link", { current: "page" }).textContent).toBe(
      "Dashboard",
    );
  },
);
it("closes the mobile menu on Escape and keyboard navigation", async () => {
  const user = userEvent.setup();
  visit("/profile");
  const open = await screen.findByRole("button", { name: "Open menu" });
  open.focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await vi.waitFor(() => expect(document.activeElement).toBe(open));
  await user.keyboard("{Enter}");
  const menu = await screen.findByRole("dialog");
  within(menu).getByRole("link", { name: "Packages" }).focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("heading", { name: "Packages" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it.each(["/", "/projects", "/projects/12", "/watchlist", "/profile"])(
  "requires login for %s",
  async (path) => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));
    const history = visit(path);
    await screen.findByRole("heading", { name: "Log in" });
    expect(history.location.pathname).toBe("/login");
  },
);
it.each([
  ["/packages", "Packages"],
  ["/packages/react", "Package Details"],
  ["/compare", "Compare"],
])("allows guest access to %s", async (path, title) => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));
  visit(path);
  await screen.findByRole("heading", { name: title });
});

it("checks both password fields while typing without submitting", async () => {
  const user = userEvent.setup();
  const api = vi.fn(async () => new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", api);
  visit("/register");
  await user.type(await screen.findByLabelText("Name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.org");
  await user.type(screen.getByLabelText("Password"), "Abcdef1!");
  const confirmation = screen.getByLabelText("Confirm password");
  const submit = screen.getByRole<HTMLButtonElement>("button", {
    name: "Create account",
  });
  expect(screen.queryByRole("alert")).toBeNull();
  await user.type(confirmation, "Abcdef1");
  expect(screen.getByRole("alert").textContent).toMatch(/do not match/);
  expect(submit.disabled).toBe(true);
  await user.type(confirmation, "!");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(submit.disabled).toBe(false);
  await user.type(screen.getByLabelText("Password"), "x");
  expect(confirmation.getAttribute("aria-invalid")).toBe("true");
  await user.clear(confirmation);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
});
it("clears the profile when the session expires", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({
      name: "Ada",
      email: "ada@example.org",
      expiresAt: new Date(Date.now() + 300).toISOString(),
    }),
  );
  visit("/profile");
  await screen.findByText("ada@example.org");
  await screen.findByRole("heading", { name: "Log in" });
  expect(screen.queryByText("ada@example.org")).toBeNull();
});

it("blocks registration with spaces before submitting", async () => {
  const user = userEvent.setup();
  visit("/register");
  await user.type(await screen.findByLabelText("Name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.org");
  await user.type(screen.getByLabelText("Password"), "Abc def1!");
  await user.type(screen.getByLabelText("Confirm password"), "Abc def1!");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect((await screen.findByRole("alert")).textContent).toContain("No spaces");
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("shows unmet password rules only after confirmation starts and updates them live", async () => {
  const user = userEvent.setup();
  visit("/register");
  await user.type(await screen.findByLabelText("Email"), "ada@example.org");
  const password = await screen.findByLabelText("Password");
  const confirm = screen.getByLabelText("Confirm password");
  await user.type(password, "Abcdef");
  await user.click(confirm);
  expect(screen.queryByRole("alert")).toBeNull();
  await user.keyboard("A");
  expect(screen.getByText(/Add a digit/).textContent).toContain(
    "Add a special character.",
  );
  await user.type(password, "1");
  expect(screen.queryByText(/Add a digit/)).toBeNull();
  expect(screen.getByText(/Add a special character/)).toBeTruthy();
  await user.type(password, "!");
  expect(password.hasAttribute("aria-invalid")).toBe(false);
  expect(screen.getByRole("alert").textContent).toContain("do not match");
  await user.type(confirm, "bcdef1!");
  expect(screen.queryByRole("alert")).toBeNull();
});

it.each(["/login", "/register"])(
  "validates email after password entry on %s",
  async (path) => {
    const user = userEvent.setup();
    visit(path);
    const email = await screen.findByLabelText("Email");
    const password = screen.getByLabelText("Password");
    const submit = screen.getByRole<HTMLButtonElement>("button", {
      name: path === "/login" ? "Log in" : "Create account",
    });
    await user.type(email, "ada@example");
    await user.click(password);
    expect(screen.queryByRole("alert")).toBeNull();
    await user.keyboard("A");
    expect(screen.getByRole("alert").textContent).toMatch(/valid email/);
    expect(submit.disabled).toBe(true);
    await user.type(email, ".org");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(submit.disabled).toBe(false);
    await user.clear(email);
    expect(screen.getByRole("alert").textContent).toMatch(/Enter your email/);
  },
);

it.each(["/login", "/register"])(
  "toggles only the primary password on %s",
  async (path) => {
    const user = userEvent.setup();
    visit(path);
    const password = await screen.findByLabelText<HTMLInputElement>("Password");
    await user.type(password, "Abcdef1!");
    expect(password.type).toBe("password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    if (path === "/register") {
      const confirm =
        screen.getByLabelText<HTMLInputElement>("Confirm password");
      expect(confirm.type).toBe("password");
      expect(
        screen.queryByRole("button", { name: /password confirmation/i }),
      ).toBeNull();
    }
    screen.getByRole("button", { name: "Hide password" }).focus();
    await user.keyboard("{Enter}");
    expect(password.type).toBe("password");
    expect(password.value).toBe("Abcdef1!");
    expect(fetch).toHaveBeenCalledTimes(1);
  },
);

it("confirms an email only after the user clicks the button", async () => {
  const token = "a".repeat(43);
  const api = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", api);
  visit("/confirm-email#" + token);
  const button = await screen.findByRole("button", {
    name: "Confirm registration",
  });
  expect(api).toHaveBeenCalledTimes(1);
  await userEvent.click(button);
  await screen.findByRole("heading", { name: "Email confirmed" });
  expect(api).toHaveBeenCalledWith(
    "/api/auth/confirm",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  );
});

it("shows the check-email page without a login form after registration", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(null, { status: url === "/api/auth/register" ? 201 : 401 }),
  );
  const history = visit("/register");
  await user.type(await screen.findByLabelText("Name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.org");
  await user.type(screen.getByLabelText("Password"), "Abcdef1!");
  await user.type(screen.getByLabelText("Confirm password"), "Abcdef1!");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: "Check your inbox" });
  expect(history.location.pathname).toBe("/check-email");
  expect(screen.queryByLabelText("Password")).toBeNull();
});

it("keeps logout available when the session check fails", async () => {
  const api = vi.fn(
    async (url: string) =>
      new Response(null, { status: url.endsWith("/logout") ? 204 : 503 }),
  );
  vi.stubGlobal("fetch", api);
  visit("/profile");
  await screen.findByText(/Session unavailable/);
  expect(screen.queryByRole("heading", { name: "Profile" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Log out" }));
  await screen.findByRole("heading", { name: "Log in" });
  expect(api).toHaveBeenCalledWith(
    "/api/auth/logout",
    expect.objectContaining({ method: "POST" }),
  );
});

it.each([
  ["EMAIL_UNCONFIRMED", /Confirm your email/],
  ["REQUEST_REJECTED", /Request blocked/],
  ["UNKNOWN", /Access denied/],
] as const)("explains login rejection %s", async (code, message) => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.endsWith("/me")
      ? new Response(null, { status: 401 })
      : Response.json({ code }, { status: 403 }),
  );
  const user = userEvent.setup();
  visit("/login");
  await user.type(await screen.findByLabelText("Email"), "ada@example.org");
  await user.type(screen.getByLabelText("Password"), "Abcdef1!");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(message);
});

it("resets pagination and opens a scoped result for guests", async () => {
  const name = "@scope/tool";
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.startsWith("/api/auth")) return new Response(null, { status: 401 });
    calls.push(url);
    if (url.includes("details"))
      return Response.json({
        name,
        latest: "1.0.0",
        fetchedAt: new Date().toISOString(),
        version: { dependencies: { react: "^19" } },
      });
    return Response.json({ items: [{ name }], more: true });
  });
  const history = visit("/packages");
  const user = userEvent.setup();
  const input = await screen.findByLabelText("Package name or keywords");
  await user.type(input, "   {Enter}");
  expect(calls).toEqual([]);
  await user.type(input, "tool{Enter}");
  await user.click(await screen.findByText("Next"));
  await screen.findByText("Page 2");
  const search = screen.getByLabelText("Package name or keywords");
  await user.clear(search);
  await user.type(search, name + "{Enter}");
  await screen.findByText("Page 1");
  expect(calls.at(-1)).toBe("/api/packages?q=%40scope%2Ftool&page=1");
  await user.click(await screen.findByText(name));
  await screen.findByText("^19");
  expect(calls.at(-1)).toBe("/api/packages/details?name=%40scope%2Ftool");
  expect(decodeURIComponent(history.location.pathname)).toBe(
    "/packages/" + name,
  );
});

it("retries the same search after an unavailable search endpoint", async () => {
  let attempts = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.startsWith("/api/auth")) return new Response(null, { status: 401 });
    if (++attempts === 1) return new Response(null, { status: 404 });
    return Response.json({ items: [{ name: "react" }], more: false });
  });
  visit("/packages?q=react&page=1");
  await screen.findByText("Unable to load npm data.");
  await userEvent.click(screen.getByRole("button", { name: "Search" }));
  await screen.findByText("react");
  expect(screen.queryByText("Page 1")).toBeNull();
  expect(attempts).toBe(2);
});

it.each(["123", "true", "null", "1.00", "9007199254740993"])(
  "preserves search text %s from a direct URL",
  async (q) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.startsWith("/api/auth")
          ? new Response(null, { status: 401 })
          : Response.json({ items: [], more: false }),
      ),
    );
    visit("/packages?q=" + q);
    await screen.findByText("No packages found.");
    expect(fetch).toHaveBeenCalledWith(
      "/api/packages?q=" + q + "&page=1",
      expect.anything(),
    );
    expect(screen.queryByText("Page 1")).toBeNull();
  },
);

it("marks stale package metadata and retries the request", async () => {
  let stale = true;
  vi.stubGlobal("fetch", async (url: string) =>
    url.startsWith("/api/auth")
      ? new Response(null, { status: 401 })
      : Response.json({
          name: "react",
          latest: stale ? "1.0.0" : "2.0.0",
          stale,
          fetchedAt: new Date().toISOString(),
          version: null,
        }),
  );
  visit("/packages/react");
  await screen.findByText(/Stale data/);
  await screen.findByText("1.0.0");
  stale = false;
  await userEvent.click(screen.getByText("Retry"));
  await screen.findByText("2.0.0");
  expect(screen.queryByText(/Stale data/)).toBeNull();
});
