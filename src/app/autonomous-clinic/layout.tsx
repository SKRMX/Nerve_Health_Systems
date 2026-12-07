import type { ReactNode } from "react";
import { PortalLayout } from "@/components/autonomous/portal-layout";

// Clinic administrators get the same authenticated navigation as doctors,
// while the clinic API independently verifies entitlement and admin role.
export default function ClinicAdminLayout({ children }: { children: ReactNode }) {
  return <PortalLayout>{children}</PortalLayout>;
}
