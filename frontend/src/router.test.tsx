import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { createAppRouter } from "./router";

beforeEach(() => {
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
  render(<RouterProvider router={createAppRouter(history)} />);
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
  await user.click(within(header).getByRole("link", { name: "Profile" }));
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
