/** The sections of Settings that links lead to, by their id on the page. */
export const YOUR_DATA_ID = "your-data";
export const ABOUT_YOUR_DATA_ID = "about-your-data";

/** Where a link to one of them leads. */
export function settingsUrl(sectionId: string) {
  return `/settings#${sectionId}`;
}
