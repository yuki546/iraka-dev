import { ExternalLink } from "@/components/external-link";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t text-sm sm:mt-26">
      <div className="page-width flex flex-wrap items-center justify-between gap-x-4 py-5 sm:py-9">
        <ul className="flex gap-4 sm:gap-7">
          <li>
            <ExternalLink href={site.repository}>GitHub</ExternalLink>
          </li>
          <li>
            <ExternalLink href={site.x}>X</ExternalLink>
          </li>
          <li>
            <ExternalLink href={site.zenn}>Zenn</ExternalLink>
          </li>
        </ul>
        <small className="text-muted-foreground text-xs">
          © 2026 {site.name}
        </small>
      </div>
    </footer>
  );
}
