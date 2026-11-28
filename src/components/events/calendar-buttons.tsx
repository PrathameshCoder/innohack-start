"use client";

// Put an event in your own calendar. The app does not sign in anywhere: the link
// opens Google Calendar with the event filled in, the file works in any calendar.
import { CalendarPlusIcon, DownloadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { googleCalendarUrl, icsFile, icsFileName, type CalendarEvent } from "@/lib/calendar/calendar";

function download(event: CalendarEvent) {
  try {
    const url = URL.createObjectURL(new Blob([icsFile(event)], { type: "text/calendar;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = icsFileName(event);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // Give the browser time to start the download.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (error) {
    console.error(error);
    toast.error("The calendar file could not be made.");
  }
}

export function CalendarButtons({ event }: { event: CalendarEvent }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="h-10">
          <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
            <CalendarPlusIcon />
            Add to Google Calendar
          </a>
        </Button>
        <Button type="button" variant="outline" className="h-10" onClick={() => download(event)}>
          <DownloadIcon />
          Download .ics
        </Button>
      </div>
      {event.endTime ? null : (
        <p className="text-xs text-muted-foreground">
          No end time was given, so the calendar entry starts and ends at {event.startTime}.
        </p>
      )}
    </div>
  );
}
