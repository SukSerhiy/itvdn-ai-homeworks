import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from "@tanstack/react-router";
import { Layout } from "./components/Layout";
import { Placeholder, NotFound } from "./pages/Placeholder";

import { AuthForm, Profile, ConfirmEmail, CheckEmail } from "./pages/Auth";
type Parent = "/packages" | "/projects";
declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    title?: string;
    description?: string;
    parent?: Parent;
    private?: boolean;
  }
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
const root = createRootRoute({
  component: Layout,
  notFoundComponent: NotFound,
});
function page<const Path extends string>(
  path: Path,
  title: string,
  description: string,
  parent?: Parent,
) {
  return createRoute({
    getParentRoute: () => root,
    path,
    component: path === "/profile" ? Profile : Placeholder,
    staticData: {
      title,
      description,
      parent,
      private: [
        "/",
        "/projects",
        "/projects/$id",
        "/watchlist",
        "/profile",
      ].includes(path),
    },
  });
}
const routeTree = root.addChildren([
  createRoute({
    getParentRoute: () => root,
    path: "/check-email",
    component: CheckEmail,
    staticData: { title: "Check your inbox" },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/confirm-email",
    component: ConfirmEmail,
    staticData: { title: "Confirm email" },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/login",
    component: AuthForm,
    staticData: { title: "Log in" },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/register",
    component: () => <AuthForm register />,
    staticData: { title: "Create account" },
  }),
  page("/", "Dashboard", "Overview of your projects and tracked packages."),
  page("/packages", "Packages", "Search for public npm packages here."),
  page(
    "/packages/$name",
    "Package Details",
    "Package information will appear here.",
    "/packages",
  ),
  page("/compare", "Compare", "Compare npm packages side by side."),
  page("/projects", "My Projects", "Your projects will appear here."),
  page(
    "/projects/$id",
    "Project Details",
    "Project dependencies will appear here.",
    "/projects",
  ),
  page(
    "/watchlist",
    "Watchlist",
    "New releases of tracked packages will appear here.",
  ),
  createRoute({
    getParentRoute: () => root,
    path: "/$",
    component: NotFound,
    staticData: { title: "404" },
  }),
  page("/profile", "Profile", "Your account settings will appear here."),
]);
export function createAppRouter(history?: RouterHistory) {
  return createRouter({ routeTree, history, notFoundMode: "root" });
}
