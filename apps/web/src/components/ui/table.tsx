// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import {
  TableCell as KineticTableCell,
  TableHead as KineticTableSection,
  TableHeader as KineticTableHeadCell,
} from "@kineticui/ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export {
  Table,
  TableBody,
  TableCaption,
  TableFoot as TableFooter,
  TableRow,
} from "@kineticui/ui";

/*
 * The names are swapped between the two libraries: in Kinetic, TableHead is the <thead> and
 * TableHeader is a <th>. Tracklane keeps shadcn's names: TableHeader = <thead>, TableHead = <th>.
 */
export const TableHeader = KineticTableSection;

export function TableHead({ className, ...props }: ComponentProps<typeof KineticTableHeadCell>) {
  return <KineticTableHeadCell className={cn("whitespace-nowrap", className)} {...props} />;
}

export function TableCell({ className, ...props }: ComponentProps<typeof KineticTableCell>) {
  return <KineticTableCell className={cn("whitespace-nowrap", className)} {...props} />;
}
