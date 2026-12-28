import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { Logo } from "@/components/logo";
import { NavLink } from "@/components/nav-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { site } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="page-width flex h-18 items-center justify-between sm:h-22">
      <Link
        href="/"
        aria-label="iraka トップ"
        className="inline-flex min-h-11 items-center"
      >
        <Logo className="h-5 sm:h-7.5" />
      </Link>
      <div className="flex items-center gap-1 text-xs max-sm:-mr-3 sm:gap-8 sm:text-sm lg:gap-12">
        <nav aria-label="メイン">
          <ul className="flex items-center gap-3 sm:gap-8 lg:gap-12">
            <li>
              <NavLink href="/works">実績</NavLink>
            </li>
            <li>
              <ExternalLink href={site.repository}>GitHub</ExternalLink>
            </li>
          </ul>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
