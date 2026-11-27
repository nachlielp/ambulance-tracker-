import * as React from "react";
import { NavLink, Link } from "react-router-dom";
import { UserButton } from "@clerk/clerk-react";
import { cn } from "@/lib/utils";
import { useData } from "@/lib/data";
import { IconClock, IconHome, IconKey, IconList, IconShare } from "@/components/Icons";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; end?: boolean };

function useNav(): NavItem[] {
  const { me } = useData();
  return [
    { to: "/", label: "בית", icon: IconHome, end: true },
    { to: "/records", label: "רשומות", icon: IconList },
    { to: "/export", label: "ייצוא", icon: IconShare },
    { to: "/history", label: "היסטוריה", icon: IconClock },
    ...(me.is_admin ? [{ to: "/admin", label: "ניהול", icon: IconKey }] : []),
  ];
}

/**
 * One navigation, two placements: a bottom tab bar on phones (thumb zone) and
 * the same items in the top bar from md up. Active = accent tint, everywhere.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  const nav = useNav();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b-[1.5px] border-line bg-paper/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-[18px] md:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-8 w-8 shrink-0 rounded-lg" />
            <span className="truncate text-[15px] font-extrabold tracking-tight">
              צוות בית אל
              <span className="hidden font-semibold text-muted sm:inline"> · ניהול חוסרים</span>
            </span>
          </Link>
          <nav className="ms-auto hidden items-center gap-1 md:flex" aria-label="ניווט ראשי">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn("btn-ghost gap-1.5", isActive && "bg-tint text-brand hover:bg-tint hover:text-brand")
                }
              >
                <item.icon className="text-base" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex h-8 w-8 items-center justify-center md:ms-2">
            <UserButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-[18px] pt-5 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-6 md:pt-8 md:pb-16">
        {children}
      </main>

      <nav
        aria-label="ניווט ראשי"
        className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="flex h-16">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold",
                  isActive ? "text-brand" : "text-muted",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "flex h-7 w-12 items-center justify-center rounded-md text-xl transition-colors",
                      isActive && "bg-tint",
                    )}
                  >
                    <item.icon />
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
