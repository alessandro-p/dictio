import { ScreenNotice } from "@/components/screen-notice";

export function MissingGlossary() {
  return (
    <ScreenNotice
      title="This glossary isn't here"
      href="/"
      action="Go to your glossaries"
    >
      Glossaries live only in the browser that created them. This one may have
      been deleted, or made in another browser.
    </ScreenNotice>
  );
}
