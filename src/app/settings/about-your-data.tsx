import { SettingsSectionLink } from "@/components/settings-section-link";
import { buttonVariants } from "@/components/ui/button";
import { YOUR_DATA_ID } from "@/lib/settings-url";

export function AboutYourData() {
  return (
    <div className="flex max-w-prose flex-col gap-6">
      <Part title="Where your data lives">
        <p>
          Your glossaries live only in this browser, on this device. There is no
          account and no sync.
        </p>
        <p>
          Deleting this site&apos;s data in the browser deletes them too. A link
          to a glossary works only here, in this browser.
        </p>
      </Part>
      <Part title="Nothing leaves your browser">
        <p>
          What you write is never sent anywhere. dictio has no analytics, no
          cookies and no trackers.
        </p>
      </Part>
      <Part title="Install dictio to keep your data">
        <p>
          Installing dictio from your browser&apos;s menu is the recommended way
          to keep your data. If it isn&apos;t installed, Safari deletes its data
          after 7 days without a visit.
        </p>
        <p>
          On iPhone and iPad, the Home Screen app starts empty. To bring your
          glossaries along:
        </p>
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li>In Safari, tap Share, then Add to Home Screen.</li>
          <li>Still in Safari, export your data.</li>
          <li>Open dictio from the Home Screen and import the file.</li>
        </ol>
      </Part>
      <Part title="Export is the real backup">
        <p>
          A browser can lose its data even with dictio installed. Keep an
          exported file somewhere safe, and import it if that happens.
        </p>
        <SettingsSectionLink
          sectionId={YOUR_DATA_ID}
          className={buttonVariants({
            variant: "outline",
            className: "self-start",
          })}
        >
          Go to Your data
        </SettingsSectionLink>
      </Part>
    </div>
  );
}

function Part({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-base">{title}</h3>
      {children}
    </div>
  );
}
