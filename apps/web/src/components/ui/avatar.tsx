// Kinetic UI's Avatar, adapted. See docs/ARCHITECTURE.md (UI).
import { Avatar as KineticAvatar } from "@kineticui/ui";
import { cn } from "@/lib/utils";

interface AvatarProps {
  /** Photo URL; the initials show while it loads, or if there is none. */
  src?: string | null;
  /** Read out to screen readers. Leave empty for a decorative avatar next to the name. */
  name?: string;
  /** What shows without a photo, such as "KN" or a project key. */
  initials: string;
  /** Background without a photo: a hex colour (the text picks black or white to match). */
  color?: string;
  /** Rounded square (projects, workspaces) rather than a circle (people). */
  square?: boolean;
  /** Its size, such as size-6; the initials scale with it. Default size-8. */
  className?: string;
}

/*
 * Kinetic's Avatar has five fixed sizes. Tracklane sizes avatars with a class, so the inner
 * avatar fills the outer box, and its initials scale with the box (container query units).
 */
export function Avatar({ src, name, initials, color, square, className }: AvatarProps) {
  return (
    <KineticAvatar
      src={src ?? undefined}
      alt={name ?? ""}
      fallback={initials}
      color={color}
      className={cn(
        "size-8 rounded-full [container-type:inline-size] [&>span:first-child]:size-full [&>span:first-child]:text-[38cqw]",
        square && "rounded-[28%] [&>span:first-child]:rounded-[28%]",
        className,
      )}
    />
  );
}
