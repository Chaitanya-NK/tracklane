// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { DropdownMenuItem as KineticDropdownMenuItem } from "@kineticui/ui";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import { type ComponentProps, type ComponentRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@kineticui/ui";

/** Kinetic's menu item styling, for items that render their own element (asChild). */
export const menuItemClass =
  "relative flex cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 py-2 outline-none transition-colors data-[highlighted]:bg-surface-overlay data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-muted";

type ItemProps = ComponentProps<typeof KineticDropdownMenuItem> & { asChild?: boolean };

/*
 * Kinetic's item always hands Radix two children (the label and an optional shortcut), which
 * breaks asChild (Radix wants exactly one). Menu items that are links (asChild) render the
 * Radix item directly with the same styling.
 */
export const DropdownMenuItem = forwardRef<ComponentRef<typeof KineticDropdownMenuItem>, ItemProps>(
  function DropdownMenuItem({ asChild, className, destructive, shortcut, ...props }, ref) {
    if (asChild) {
      return (
        <MenuPrimitive.Item
          ref={ref}
          asChild
          className={cn(menuItemClass, destructive && "text-danger [&_svg]:text-danger", className)}
          {...props}
        />
      );
    }
    return (
      <KineticDropdownMenuItem
        ref={ref}
        className={className}
        destructive={destructive}
        shortcut={shortcut}
        {...props}
      />
    );
  },
);
