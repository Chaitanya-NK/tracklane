import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

// Dark enough for white initials to reach WCAG AA contrast (Tailwind's sky-700, violet-600…).
const TONES = [
  "#0369a1",
  "#7c3aed",
  "#047857",
  "#b45309",
  "#e11d48",
  "#0f766e",
  "#4f46e5",
  "#c2410c",
];

/** The project key on a square avatar; its colour is stable per key. */
export function ProjectAvatar({
  projectKey,
  className,
}: {
  projectKey: string;
  className?: string;
}) {
  const hash = [...projectKey].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <Avatar
      square
      initials={projectKey.slice(0, 3)}
      color={TONES[hash % TONES.length]}
      className={cn("size-7 font-bold", className)}
    />
  );
}
