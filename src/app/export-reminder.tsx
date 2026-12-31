"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import {
  addDays,
  daysAgoText,
  daysBetween,
  today,
  type CalendarDate,
} from "@/lib/calendar-date";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { snoozeExportReminder, type LastExport } from "@/lib/storage";
import { useExport } from "@/lib/use-export";
import { useToday } from "@/lib/use-today";

const REMINDER_DAYS = 30;

/** Asks a person who has something to lose for an export, once it's due. */
export function ExportReminder({
  hasEntries,
  lastExport,
  snoozedUntil,
  findNextFocus,
}: {
  hasEntries: boolean;
  lastExport: LastExport | null;
  /** The day from which it can show again, if it has been dismissed. */
  snoozedUntil: CalendarDate | null;
  /** What gets the focus that the reminder had when it goes. */
  findNextFocus: () => HTMLElement | null;
}) {
  const headingId = useId();
  const currentDate = useToday();
  const { handleExport, exportFailure } = useExport(lastExport);
  const [dismissFailed, setDismissFailed] = useState(false);
  const isDue =
    hasEntries &&
    (lastExport === null ||
      daysBetween(lastExport.date, currentDate) >= REMINDER_DAYS) &&
    (snoozedUntil === null || currentDate >= snoozedUntil);
  const sectionRef = useFocusOnceGone(findNextFocus);
  if (!isDue) return null;

  async function handleDismiss() {
    // Taken away first, so that a second failure is announced too.
    setDismissFailed(false);
    const result = await snoozeExportReminder(addDays(today(), REMINDER_DAYS));
    setDismissFailed(!result.ok);
  }

  const failure = dismissFailed
    ? "Couldn't dismiss this. Try again."
    : exportFailure;

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className="mb-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={headingId} className="text-lg">
              Back up your data
            </h2>
          </CardTitle>
          <CardDescription>
            {lastExport === null
              ? "You haven't exported your data yet."
              : `Your last export was ${daysAgoText(lastExport.date, currentDate)}.`}{" "}
            This browser can lose it. An exported file is the real backup.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={ignoreSecondTap(() => {
                setDismissFailed(false);
                void handleExport();
              })}
            >
              Export
            </Button>
            <Button variant="ghost" onClick={ignoreSecondTap(handleDismiss)}>
              Dismiss for {REMINDER_DAYS} days
            </Button>
          </div>
          {failure && <FieldError>{failure}</FieldError>}
        </CardContent>
      </Card>
    </section>
  );
}

/**
 * For the element of the ref it gives: focuses what it finds, if focus was in
 * that element as it went.
 */
function useFocusOnceGone(find: () => HTMLElement | null) {
  const hadFocus = useRef(false);
  const ref = useCallback<React.RefCallback<HTMLElement>>((element) => {
    if (!element) return;
    // Run while the element is still in the page, with any focus it has.
    return () => {
      hadFocus.current = element.contains(document.activeElement);
    };
  }, []);
  // Hiding the route runs that too, though nothing has gone. So it is forgotten
  // as the route is shown again.
  useLayoutEffect(() => {
    hadFocus.current = false;
  }, []);
  useEffect(() => {
    if (hadFocus.current) find()?.focus({ preventScroll: true });
    hadFocus.current = false;
  });
  return ref;
}
