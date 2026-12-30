import { Suspense } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
} from "@/components/ui/sidebar";
import { CommandMenu } from "./command-menu";
import { CreateIssueMenuButton } from "./create-issue-menu-button";
import { InboxBadge } from "@/features/notifications/server";
import { NavMain } from "./nav-main";
import { UserNav, UserNavFallback } from "./user-nav";
import { WorkspaceSwitcher, WorkspaceSwitcherFallback } from "./workspace-switcher";

export function AppSidebar({ params }: { params: Promise<{ workspace: string }> }) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Suspense fallback={<WorkspaceSwitcherFallback />}>
          <WorkspaceSwitcher params={params} />
        </Suspense>
        <SidebarMenu>
          <SidebarMenuItem className="flex gap-1.5">
            <Suspense fallback={<SidebarMenuSkeleton showIcon />}>
              <CommandMenu />
            </Suspense>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <CreateIssueMenuButton />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {/* Links depend on the URL, so they stream in after the static shell. */}
        <Suspense
          fallback={
            <SidebarGroup>
              {Array.from({ length: 7 }, (_, i) => (
                <SidebarMenuSkeleton key={i} showIcon />
              ))}
            </SidebarGroup>
          }
        >
          <NavMain
            badges={{
              inbox: (
                <Suspense fallback={null}>
                  <InboxBadge params={params} />
                </Suspense>
              ),
            }}
          />
        </Suspense>
      </SidebarContent>
      <SidebarFooter>
        <Suspense fallback={<UserNavFallback />}>
          <UserNav />
        </Suspense>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
