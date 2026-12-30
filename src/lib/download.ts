import "client-only";

/** How long a browser may take to start on a download, to be safe. */
const DOWNLOAD_START_MS = 60_000;

/** Saves a text to the person's downloads, as a JSON file with this name. */
export function downloadJson(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads the file after the click, and says nothing once it has.
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_START_MS);
}
