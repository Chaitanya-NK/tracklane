import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/shared/brand-mark";
import { siteConfig } from "@/config/site";

/** Minimal full-page frame for flows outside a workspace (onboarding, invitations). */
export function CenteredCardLayout({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  /** Room for a multi-step form, such as onboarding. */
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-surface-raised/40 p-6">
      <Link href="/" prefetch={false} className="flex items-center gap-2 font-semibold">
        <BrandMark className="size-7" />
        {siteConfig.name}
      </Link>
      <main
        id="main"
        tabIndex={-1}
        className={cn("w-full outline-none", wide ? "max-w-2xl" : "max-w-md")}
      >
        {children}
      </main>
    </div>
  );
}
