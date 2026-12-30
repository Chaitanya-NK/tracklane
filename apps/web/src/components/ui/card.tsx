// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import type { ComponentProps } from "react";
import {
  Card as KineticCard,
  CardDescription,
  CardFooter as KineticCardFooter,
  CardHeader as KineticCardHeader,
  CardTitle,
} from "@kineticui/ui";
import { cn } from "@/lib/utils";

/*
 * Kinetic's Card pads the card itself. Tracklane pages pad the header, content and footer instead
 * (many pass px-4 or py-4 to tighten one part), so the card keeps vertical padding and each part
 * carries the horizontal padding.
 */
export function Card({ className, ...props }: ComponentProps<typeof KineticCard>) {
  return <KineticCard className={cn("gap-6 rounded-xl px-0 py-6", className)} {...props} />;
}

export function CardHeader({ className, ...props }: ComponentProps<typeof KineticCardHeader>) {
  return (
    <KineticCardHeader
      className={cn(
        "grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto]",
        className,
      )}
      {...props}
    />
  );
}

export function CardAction({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<typeof KineticCardFooter>) {
  return <KineticCardFooter className={cn("justify-start px-6", className)} {...props} />;
}

export { CardDescription, CardTitle };
