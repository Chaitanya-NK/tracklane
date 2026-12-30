import { Avatar } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface AvatarUser {
  name: string;
  image?: string | null;
}

/** A person's photo, or their initials. Size it with a class, such as size-8. */
export function UserAvatar({ user, className }: { user: AvatarUser; className?: string }) {
  return (
    <Avatar src={user.image} initials={initials(user.name)} className={cn("size-6", className)} />
  );
}
