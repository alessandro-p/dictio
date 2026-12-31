import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ABOUT_YOUR_DATA_ID, YOUR_DATA_ID } from "@/lib/settings-url";

import { AboutYourData } from "./about-your-data";
import { Appearance } from "./appearance";
import { AppearanceSkeleton } from "./appearance-skeleton";
import { SettingsHeader } from "./settings-header";
import { YourData } from "./your-data";
import { YourDataSkeleton } from "./your-data-skeleton";

const APPEARANCE_ID = "appearance";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    // The Undo bar can follow a person here. On a phone it sits in the room at
    // the end. A wide screen has no such room, and the bar comes after the page.
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 p-4 pb-24 md:p-6">
      <SettingsHeader />
      <SettingsSection id={APPEARANCE_ID} title="Appearance">
        <Suspense fallback={<AppearanceSkeleton />}>
          <Appearance labelledBy={headingId(APPEARANCE_ID)} />
        </Suspense>
      </SettingsSection>
      <SettingsSection id={YOUR_DATA_ID} title="Your data">
        <p className="mb-4 text-muted-foreground">
          Export downloads one file with all your glossaries and entries. Import
          replaces everything here with what such a file has.
        </p>
        <Suspense fallback={<YourDataSkeleton />}>
          <YourData />
        </Suspense>
      </SettingsSection>
      <SettingsSection id={ABOUT_YOUR_DATA_ID} title="About your data">
        <AboutYourData />
      </SettingsSection>
    </main>
  );
}

const headingId = (sectionId: string) => `${sectionId}-heading`;

function SettingsSection({
  id,
  title,
  children,
}: {
  /** What a link to the section ends in. */
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={headingId(id)}
      // For a link to the section to move focus to.
      tabIndex={-1}
      className="scroll-mt-4 rounded-xl"
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={headingId(id)} className="text-lg">
              {title}
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  );
}
