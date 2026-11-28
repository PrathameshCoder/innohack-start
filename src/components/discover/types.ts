// How a screen asks for a different search.
import type { Query } from "@/lib/discovery/application/discover";

export type Change = (change: Partial<Query>) => void;
