// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { Input as KineticInput } from "@kineticui/ui";
import { type ComponentProps, type ComponentRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

type InputProps = ComponentProps<typeof KineticInput>;

/*
 * Kinetic's Input is a bordered box (a div) around a bare <input>, and its className reaches the
 * inner input. Tracklane passes layout classes (width, padding for an icon, hidden) meant for the
 * box, so className goes to the wrapper. File pickers stay a native input styled to match.
 */
export const Input = forwardRef<ComponentRef<typeof KineticInput>, InputProps>(function Input(
  { className, wrapperClassName, type, ...props },
  ref,
) {
  if (type === "file") {
    return (
      <input
        ref={ref}
        type="file"
        className={cn(
          "flex h-[var(--kn-control-h,2.75rem)] w-full min-w-0 items-center rounded-xl border border-border bg-background px-1.5 text-sm text-muted outline-none",
          "file:me-3 file:h-[calc(var(--kn-control-h,2.75rem)-0.75rem)] file:rounded-lg file:border-0 file:bg-surface-raised file:px-3 file:text-sm file:font-medium file:text-foreground",
          "focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--kn-ring)] disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
        {...props}
      />
    );
  }
  return (
    <KineticInput ref={ref} type={type} wrapperClassName={cn(className, wrapperClassName)} {...props} />
  );
});
