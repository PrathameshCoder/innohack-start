import type { Metadata } from "next";
import { HelperView } from "@/components/views/helper-view";

export const metadata: Metadata = { title: "Event helper" };

export default function HelperPage() {
  return <HelperView />;
}
