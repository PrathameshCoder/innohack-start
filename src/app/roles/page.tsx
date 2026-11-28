import type { Metadata } from "next";
import { RolesView } from "@/components/views/roles-view";

export const metadata: Metadata = { title: "Roles" };

export default function RolesPage() {
  return <RolesView />;
}
