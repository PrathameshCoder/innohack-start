import type { Metadata } from "next";
import { BoardView } from "@/components/views/board-view";

export const metadata: Metadata = { title: "Ask and offer" };

export default function BoardPage() {
  return <BoardView />;
}
