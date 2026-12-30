// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { Popover as PopoverPrimitive } from "radix-ui";

export { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@kineticui/ui";

/** Positions the popover against an element other than its trigger. */
export const PopoverAnchor = PopoverPrimitive.Anchor;
