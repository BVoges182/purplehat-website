import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Avatar, Button, ThemeToggle, navItemClass } from "./ui";

const clientLinks = [
  ["/dashboard", "Dashboard"],
  ["/reports", "Management Reports"],
  ["/statements", "Financial Statements"],
  ["/billing", "Billing"],
  ["/request", "Request Build"],
  ["/business", "Business"],
  ["/tax", "Tax"],
];

const demoLinks = [
  ["/dashboard", "Dashboard"],
  ["/reports", "Management Reports"],
  ["/statements", "Financial Statements"],
  ["/budgets", "Budgets"],
  ["/cash-forecast", "Cash Forecast"],
  ["/kpis", "Key Ratios"],
  ["/valuation", "Valuation"],
  ["/billing", "Billing"],
  ["/request", "Request Build"],
  ["/business", "Business"],
  ["/tax", "Tax"],
];

function demoClient(user) {
  if (user?.reportTemplate === "purple-hat-demo") return true;
  if (user?.reportTemplate === "wealth-tech") return false;
  return /purple\s*hat\s*demo/i.test(String(user?.businessName || ""));
}

function withDrakeCheck(links, user) {
  if (!user || user.role === "admin" || !user.drakeCheckEnabled) return links;
  const billingAt = links.findIndex(([to]) => to === "/billing");
  const item = ["/drake-check", "Drake Check Lite"];
  if (billingAt < 0) return [...links, item];
  return [...links.slice(0, billingAt), item, ...links.slice(billingAt)];
}

export function canOpenTax(user) {
  if (!user) return false;
  if (user.role === "admin" || Boolean(user.taxAccess)) return true;
  return String(user.email || "").trim().toLowerCase() === "demo@purplehat.fun";
}

function linksFor(user) {
  const links = user.role === "admin"
    ? adminLinks
    : withDrakeCheck(demoClient(user) ? demoLinks : clientLinks, user);
  if (canOpenTax(user)) return links;
  return links.filter(([to]) => to !== "/tax");
}

const adminLinks = [
  ["/admin", "People"],
  ["/admin/reports", "Management Reports"],
  ["/admin/templates", "Client templates"],
  ["/admin/template-builder", "Client Template Builder"],
  ["/admin/invites", "Invite keys"],
  ["/admin/requests", "Build requests"],
  ["/admin/planning", "Budgets & cash"],
  ["/tax", "Tax"],
];

function Item({ to, end, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `whitespace-nowrap px-4 py-2 font-display text-sm uppercase tracking-[0.12em] ${navItemClass(isActive)}`}
    >
      {children}
    </NavLink>
  );
}

function MenuIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5">
      {open ? (
        <path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M3 5h14M3 10h14M3 15h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export default function Shell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mailWarning, setMailWarning] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [panelTop, setPanelTop] = useState(76);
  const menuRef = useRef(null);
  const panelRef = useRef(null);
  const headerRef = useRef(null);
  const links = linksFor(user);
  const wide = location.pathname.startsWith("/admin/template-builder")
    || location.pathname.startsWith("/budgets")
    || location.pathname.startsWith("/cash-forecast")
    || location.pathname.startsWith("/tax");
  const frame = wide ? "max-w-[90rem]" : "max-w-6xl";

  useEffect(() => {
    if (user.role !== "admin") return undefined;
    let stop = false;
    api.mailStatus()
      .then((data) => { if (!stop && data.warning) setMailWarning(data.warning); })
      .catch(() => {});
    return () => { stop = true; };
  }, [user.role]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onPointer(event) {
      const target = event.target;
      if (menuRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setMenuOpen(false);
    }
    function onKey(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <div className="app-shell min-h-screen overflow-x-clip">
      <header ref={headerRef} className="sticky top-0 z-20 border-b border-hairline bg-surface print:hidden">
        <div className={`mx-auto flex ${frame} flex-col gap-3 px-4 py-3 sm:px-8`}>
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <img src="/logo.png" alt="Purple Hat logo" className="h-11 w-11 shrink-0 object-contain" />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold leading-none text-heading">Thinking Hat</p>
                <p className="mt-1 truncate text-xs font-semibold text-mute">Purple Hat</p>
              </div>
            </div>
            <div ref={menuRef} className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 md:flex">
                <Avatar user={user} />
                <div className="min-w-0 text-right">
                  <p className="truncate text-sm font-semibold text-ink">{user.businessName || user.name}</p>
                  <p className="truncate text-xs text-mute">{user.email}</p>
                </div>
              </div>
              <ThemeToggle className="hidden sm:inline-flex" />
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center border border-hairline bg-surface text-ink md:hidden"
                aria-expanded={menuOpen}
                aria-controls="app-menu"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                onClick={() => {
                  if (headerRef.current) setPanelTop(headerRef.current.getBoundingClientRect().bottom + 8);
                  setMenuOpen((open) => !open);
                }}
              >
                <MenuIcon open={menuOpen} />
              </button>
              <Button variant="ghost" className="!min-h-11 !px-3 md:!min-h-10 md:!px-4" type="button" onClick={logout}>Sign out</Button>
            </div>
          </div>
          <nav className="hidden flex-wrap gap-1 md:flex" aria-label="App">
            {links.map(([to, label]) => (
              <Item key={to} to={to} end={to === "/" || to === "/dashboard" || to === "/admin"}>{label}</Item>
            ))}
          </nav>
        </div>
      </header>
      {menuOpen ? (
        <nav
          ref={panelRef}
          id="app-menu"
          className="app-menu-panel fixed inset-x-4 z-40 sm:inset-x-8 md:hidden"
          style={{ top: panelTop }}
          aria-label="App"
        >
          <div className="flex flex-col gap-1 border border-hairline bg-surface p-2">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/" || to === "/dashboard" || to === "/admin"}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => `flex min-h-11 items-center px-4 font-display text-sm uppercase tracking-[0.08em] ${navItemClass(isActive, "left")}`}
              >
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
      <main className={`mx-auto ${frame} px-4 py-8 sm:px-8`}>
        {mailWarning ? <div className="mb-4"><Alert>{mailWarning}</Alert></div> : null}
        <Outlet />
      </main>
    </div>
  );
}
