"use client";

// A message with a button that copies it. Nothing is sent.
import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function CopyBlock({ title, text }: { title: string; text: string }) {
  return (
    <Card size="sm">
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">{title}</h3>
          <Button
            variant="outline"
            className="h-10"
            aria-label={`Copy the ${title}`}
            onClick={() => {
              // Missing on pages that are not served securely.
              const copy = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"));
              copy.then(
                () => toast.success(`${title} copied.`),
                () => toast.error("Copying did not work. Select the text and copy it."),
              );
            }}
          >
            <CopyIcon />
            Copy
          </Button>
        </div>
        <pre className="rounded-lg border bg-background p-3 font-sans text-sm break-words whitespace-pre-wrap">
          {text}
        </pre>
      </CardContent>
    </Card>
  );
}
