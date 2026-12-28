"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense } from "react";

const NAV_LINK_CLASS =
  "inline-flex min-h-11 items-center font-semibold hover:text-brand-ink aria-[current]:text-brand-ink aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-6";

function ActiveNavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const current =
    pathname === href
      ? "page"
      : pathname.startsWith(`${href}/`)
        ? true
        : undefined;

  return (
    <Link href={href} aria-current={current} className={NAV_LINK_CLASS}>
      {children}
    </Link>
  );
}

/**
 * メニュー内リンク。Cache Components 下で動的ルート遷移時に静的シェルを壊さないよう
 * usePathname() の読み取りを Suspense 境界内の Leaf に閉じ込める。
 */
export function NavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <Link href={href} className={NAV_LINK_CLASS}>
          {children}
        </Link>
      }
    >
      <ActiveNavLink href={href}>{children}</ActiveNavLink>
    </Suspense>
  );
}
