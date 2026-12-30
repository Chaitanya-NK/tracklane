// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { InputGroupAddon as KineticInputGroupAddon } from "@kineticui/ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export {
  InputGroup,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@kineticui/ui";

/** Kinetic 0.9.0 drops the input's padding next to an inline addon without adding a gap; add it back. */
export function InputGroupAddon({ className, ...props }: ComponentProps<typeof KineticInputGroupAddon>) {
  return (
    <KineticInputGroupAddon
      className={cn("data-[align=inline-start]:pe-2 data-[align=inline-end]:ps-2", className)}
      {...props}
    />
  );
}
