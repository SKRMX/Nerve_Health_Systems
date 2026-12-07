import type { ReactNode } from "react";
import { PortalLayout } from "@/components/autonomous/portal-layout";

export default function AutonomousDashboardLayout({ children }: { children: ReactNode }) {
  return <PortalLayout>{children}</PortalLayout>;
}
