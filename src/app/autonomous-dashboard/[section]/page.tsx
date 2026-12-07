import { notFound } from "next/navigation";
import { PatientDirectory, RecordsDirectory } from "@/components/autonomous/patients";
import { Agenda } from "@/components/autonomous/agenda";
import { InventoryPage, FinancePage, ReportsPage, PlanPage } from "@/components/autonomous/administration";
import { ConfigurationPage } from "@/components/autonomous/configuration";
import { FeatureGate } from "@/components/autonomous/portal-layout";

export default async function AutonomousModule({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  switch (section) {
    case "agenda": return <Agenda/>;
    case "pacientes": return <PatientDirectory/>;
    case "expedientes": return <RecordsDirectory mode="expedientes"/>;
    case "recetas": return <RecordsDirectory mode="recetas"/>;
    case "inventario": return <FeatureGate feature="inventory.read"><InventoryPage/></FeatureGate>;
    case "finanzas": return <FeatureGate feature="finance.advanced"><FinancePage/></FeatureGate>;
    case "reportes": return <FeatureGate feature="reports.advanced"><ReportsPage/></FeatureGate>;
    case "configuracion": return <ConfigurationPage/>;
    case "planes": return <PlanPage/>;
    default: notFound();
  }
}
