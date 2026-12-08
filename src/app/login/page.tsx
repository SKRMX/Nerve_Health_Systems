import { redirect } from "next/navigation";

export default function LegacyAuthRedirect() {
  redirect("https://app.nervehealthsystems.com/autonomous-login");
}
