"use client";

import { NAV_ITEMS } from "@/lib/constants";
import { DiamondPlus, Menu } from "lucide-react";
import Link from "next/link";
import { useMobileNav } from "./providers/MobileNavContext";

export default function Header() {
  const { openMobileNav } = useMobileNav();

  return (
    <header
      id="header"
      className="bg-background sticky top-0 z-1 py-4 max-md:drop-shadow-md sm:static sm:py-5"
    >
      <nav className="mx-auto flex items-center justify-between gap-6 px-5 sm:max-w-5xl sm:px-6 md:justify-start lg:px-0">
        <Link
          href="/"
          className="text-mut4ed-foreground hover:bg-muted flex items-center gap-4"
        >
          <DiamondPlus className="h-8 w-8" />
          <span>iraka.dev</span>
        </Link>
        <div className="hidden gap-6 px-8 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center rounded-md p-2 font-light transition-all duration-200 ease-in-out"
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="block md:hidden">
          <button
            id="mobileMenuBtn"
            className="rounded-md p-1"
            onClick={openMobileNav}
            aria-label="Navigation"
          >
            <Menu className="h-7 w-7" />
          </button>
        </div>
      </nav>
    </header>
  );
}
