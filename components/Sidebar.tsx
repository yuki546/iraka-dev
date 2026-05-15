import Image from "next/image";
import { GitHubIcon } from "./icons/GitHubIcon";
import { XIcon } from "./icons/XIcon";

export default function Sidebar() {
  return (
    <aside className="bg-card hidden h-full rounded-md py-5 shadow-md md:block md:w-52 lg:w-64">
      <div className="flex flex-col gap-4 px-5">
        <div>
          <Image
            src="/profile_pic.webp"
            alt="Profile"
            width={144}
            height={144}
            className="mx-auto h-36 rounded-full"
          />
        </div>

        <div className="text-sm font-light tracking-wide">
          <div className="flex items-center gap-2 pb-4">
            <a
              href="https://github.com/yuki546"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary text-muted-foreground transition-colors"
            >
              <GitHubIcon className="h-5 w-5" />
            </a>
            <a
              href="https://x.com/iraka_dev"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary text-muted-foreground transition-colors"
            >
              <XIcon className="h-5 w-5" />
            </a>
          </div>
          <div className="mb-2 font-medium">
            <p>Yuki</p>
            <p>Markup Engineer</p>
            <p>Kochi, Japan</p>
          </div>
          <p className="text-muted-foreground mb-6 text-sm">
            Markup Engineer looking to start working with Next.js living in
            Kochi.
          </p>
        </div>
      </div>
    </aside>
  );
}
