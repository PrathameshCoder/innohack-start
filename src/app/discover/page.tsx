import type { Metadata } from "next";
import { DiscoverView } from "@/components/views/discover-view";

export const metadata: Metadata = { title: "Discover Events" };

export default function DiscoverPage() {
  return <DiscoverView />;
}
