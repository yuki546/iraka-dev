import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { Logo } from "@/components/logo";
import { NavLink } from "@/components/nav-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { site } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="page-width flex min-h-18 items-center justify-between gap-0 min-[360px]:gap-2 sm:min-h-22">
      <Link
        href="/"
        aria-label="iraka トップ"
        className="inline-flex min-h-11 shrink-0 items-center"
      >
        <Logo className="h-4.5 min-[360px]:h-5 sm:h-7.5" />
      </Link>
      <div className="flex min-w-0 items-center gap-0 text-xs max-sm:-mr-3 min-[360px]:gap-1 sm:gap-8 sm:text-sm lg:gap-12">
        <nav aria-label="メイン" className="min-w-0">
          <ul className="flex flex-wrap items-center justify-end gap-x-2 min-[360px]:gap-x-3 sm:gap-x-8 lg:gap-x-12">
            <li>
              <NavLink href="/works">実績</NavLink>
            </li>
            <li>
              <NavLink href="/about">プロフィール</NavLink>
            </li>
            <li>
              <ExternalLink
                href={site.repository}
                className="max-[376px]:[&_svg]:hidden"
              >
                GitHub
              </ExternalLink>
            </li>
          </ul>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
