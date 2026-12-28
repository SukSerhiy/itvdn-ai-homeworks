import {
  createLink,
  Link as MenuLink,
  Outlet,
  useMatches,
} from "@tanstack/react-router";
import {
  House,
  Box,
  ArrowRightLeft,
  Folder,
  Eye,
  User,
  Menu,
  Search,
  Radar,
  ChevronRight,
} from "lucide-react";
import { type ComponentProps, useEffect, useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";

// Only the main menu announces the current page.
const ShortcutLink = createLink((props: ComponentProps<"a">) => (
  <a {...props} aria-current={undefined} data-status={undefined} />
));

const links = [
  ["/", "Dashboard", House],
  ["/packages", "Packages", Box],
  ["/compare", "Compare", ArrowRightLeft],
  ["/projects", "My Projects", Folder],
  ["/watchlist", "Watchlist", Eye],
  ["/profile", "Profile", User],
] as const;

function Sidebar({ onSelect }: { onSelect?: () => void }) {
  const parent = useMatches().at(-1)?.staticData.parent;
  return (
    <nav
      aria-label="Main"
      className="flex h-full flex-col gap-1 overflow-y-auto bg-white px-3 pb-5"
    >
      <ShortcutLink
        to="/"
        activeOptions={{ exact: true }}
        onClick={onSelect}
        className="mb-3 flex cursor-pointer min-h-20 items-center gap-3 px-3 text-2xl font-bold tracking-tight"
      >
        <Radar
          aria-hidden
          size={42}
          strokeWidth={1.65}
          className="text-accent"
        />
        Dev Radar
      </ShortcutLink>
      {links.map(([to, label, Icon]) => (
        <div
          key={to}
          className={
            to === "/profile" ? "mt-auto border-t border-line pt-2" : ""
          }
        >
          <MenuLink
            to={to}
            activeOptions={{ exact: to !== parent }}
            onClick={onSelect}
            className="flex items-center gap-5 rounded-[10px] px-5 py-3 text-lg hover:bg-slate-100 data-[status=active]:bg-indigo-50 data-[status=active]:font-semibold data-[status=active]:text-accent"
          >
            <Icon aria-hidden size={25} />
            {label}
          </MenuLink>
        </div>
      ))}
    </nav>
  );
}
function MobileMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 48rem)");
    const close = () => setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Open menu"
        className="cursor-pointer p-2 md:hidden"
      >
        <Menu />
      </SheetTrigger>
      <SheetContent>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Sidebar onSelect={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
export function Layout() {
  const match = useMatches().at(-1);
  const title = match?.staticData.title ?? "404";
  const parent = match?.staticData.parent;
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[268px] shrink-0 border-r border-line md:block">
        <Sidebar />
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-[70px] items-center gap-2 border-b border-line bg-white px-3 text-muted md:px-8">
          <MobileMenu />
          <ShortcutLink
            to="/"
            aria-label="Home"
            className="hidden cursor-pointer sm:block"
          >
            <House size={22} />
          </ShortcutLink>
          <ChevronRight size={16} className="hidden sm:block" />
          {parent && (
            <ShortcutLink
              className="hidden items-center gap-2 hover:underline lg:flex"
              to={parent}
            >
              {links.find(([path]) => path === parent)?.[1]}
              <ChevronRight size={16} />
            </ShortcutLink>
          )}
          <span className="mr-auto truncate">{title}</span>
          <label className="hidden h-11 w-1/3 max-w-[362px] items-center gap-4 rounded-xl border border-slate-300 px-4 focus-within:border-accent lg:flex">
            <Search size={22} />
            <input
              type="search"
              className="min-w-0 flex-1 placeholder:text-muted"
              aria-label="Search packages"
              placeholder="Search packages..."
            />
          </label>
          <ShortcutLink
            to="/profile"
            aria-label="Profile"
            className="grid cursor-pointer size-10 shrink-0 place-items-center rounded-full bg-accent text-white lg:ml-6"
          >
            <User />
          </ShortcutLink>
        </header>
        <main className="p-5 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
