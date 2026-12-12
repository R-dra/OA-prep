import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-12 max-w-5xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm bg-accent" />
          {SITE_NAME}
        </Link>
        <nav aria-label="Main" className="flex gap-4 text-sm text-muted">
          <Link href="/drills" className="hover:text-fg">
            Drills
          </Link>
          <Link href="/feedback" className="hover:text-fg">
            Feedback
          </Link>
        </nav>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
