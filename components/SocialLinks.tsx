import { GitHubIcon } from "./icons/GitHubIcon";
import { XIcon } from "./icons/XIcon";
import { ZennIcon } from "./icons/ZennIcon";

const SOCIAL_LINKS = [
  { href: "https://github.com/yuki546", label: "GitHub", Icon: GitHubIcon },
  { href: "https://x.com/iraka_dev", label: "X", Icon: XIcon },
  { href: "https://zenn.dev/lunaforge", label: "Zenn", Icon: ZennIcon },
];

export default function SocialLinks() {
  return (
    <div className="flex items-center gap-2 pb-4">
      {SOCIAL_LINKS.map(({ href, label, Icon }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="hover:text-primary text-muted-foreground transition-colors"
        >
          <Icon className="h-5 w-5" />
        </a>
      ))}
    </div>
  );
}
