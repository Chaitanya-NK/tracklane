import { EmptyState as KineticEmptyState } from "@kineticui/ui";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** App-wide empty state, built on Kinetic UI's EmptyState. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <KineticEmptyState
      className={cn("rounded-xl border border-dashed", className)}
      icon={<Icon aria-hidden="true" />}
      title={title}
      description={description}
      actions={action}
    />
  );
}
