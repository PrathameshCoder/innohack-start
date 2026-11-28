import type { Metadata } from "next";
import { PitchesView } from "@/components/views/pitches-view";

export const metadata: Metadata = { title: "Pitch room" };

export default function PitchesPage() {
  return <PitchesView />;
}
