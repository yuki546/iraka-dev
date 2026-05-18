import { NAV_ITEMS } from "@/lib/constants";
import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { GitHubIcon } from "./icons/GitHubIcon";
import { XIcon } from "./icons/XIcon";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileNav({ isOpen, onClose }: MobileNavProps) {
  return (
    <div
      className={cn(
        "bg-card border-border fixed -z-10 h-[65vh] w-full transform overflow-y-auto border-t px-6 py-4 opacity-0 transition-all duration-300 ease-in-out max-sm:bottom-0 max-sm:translate-y-16 max-sm:rounded-t-lg sm:top-0 sm:right-0 sm:h-screen sm:w-1/2 sm:translate-x-12 sm:border-l",
        isOpen && "z-30 opacity-100 max-sm:translate-y-0 sm:translate-x-0",
      )}
    >
      <button
        onClick={onClose}
        className="hover:bg-muted text-muted-foreground absolute top-4 right-4 rounded-md p-1 transition-colors"
      >
        <X className="h-7 w-7" />
      </button>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4 px-4 text-xl">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className="hover:bg-muted text-muted-foreground flex items-center rounded-md p-2 font-light transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-col items-start gap-4 px-6">
          <div>
            <Image
              src="/profile_pic.webp"
              alt="Profile"
              width={96}
              height={96}
              className="mx-auto h-24 rounded-full"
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
      </div>
    </div>
  );
}
