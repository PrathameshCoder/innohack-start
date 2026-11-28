import Link from "next/link";
import { EmptyState } from "@/components/states";

export default function NotFound() {
  return (
    <EmptyState title="Page not found">
      <p>There is nothing at this address.</p>
      <Link href="/" className="mt-2 inline-block py-2 font-medium text-primary underline underline-offset-4">
        Go to the home page
      </Link>
    </EmptyState>
  );
}
