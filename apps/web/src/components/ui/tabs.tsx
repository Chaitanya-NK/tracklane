// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { Tabs as KineticTabs, TabsTrigger as KineticTabsTrigger } from "@kineticui/ui";
import { Tabs as TabsPrimitive } from "radix-ui";
import { type ComponentProps, type ComponentRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

export { TabsContent, TabsList } from "@kineticui/ui";

type TabsProps = Omit<ComponentProps<typeof KineticTabs>, "defaultValue"> & { defaultValue?: string };

/** Kinetic's Tabs needs a defaultValue; controlled tabs (value + onValueChange) don't pass one. */
export function Tabs({ defaultValue, value, ...props }: TabsProps) {
  return <KineticTabs defaultValue={defaultValue ?? value ?? ""} value={value} {...props} />;
}

/*
 * Kinetic's trigger adds its own sliding underline next to the label, so it can't take asChild.
 * Link tabs (asChild with a <Link>) get the same look with a CSS underline instead.
 */
const linkTrigger = cn(
  "relative px-3 pt-2 pb-2.5 text-sm font-medium text-subtle transition-colors outline-none",
  "hover:text-muted focus-visible:ring-2 focus-visible:ring-foreground data-[state=active]:text-foreground",
  "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full data-[state=active]:after:bg-accent",
);

export const TabsTrigger = forwardRef<
  ComponentRef<typeof KineticTabsTrigger>,
  ComponentProps<typeof KineticTabsTrigger> & { asChild?: boolean }
>(function TabsTrigger({ asChild, className, ...props }, ref) {
  if (asChild) {
    return (
      <TabsPrimitive.Trigger ref={ref} asChild className={cn(linkTrigger, className)} {...props} />
    );
  }
  return <KineticTabsTrigger ref={ref} className={className} {...props} />;
});
