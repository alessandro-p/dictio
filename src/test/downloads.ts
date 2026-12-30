import { vi } from "vitest";

/**
 * jsdom downloads nothing. This collects the files that a person would find in
 * their downloads, in order.
 */
export function collectDownloads() {
  const downloads: { name: string; text: () => Promise<string> }[] = [];
  const blobs = new Map<string, Blob>();
  // Added to the real URL, as jsdom's has neither.
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      const url = `blob:test/${blobs.size}`;
      blobs.set(url, blob);
      return url;
    },
    revokeObjectURL: (url: string) => blobs.delete(url),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const blob = blobs.get(this.href);
    if (!blob) throw new Error(`Nothing to download at ${this.href}`);
    downloads.push({ name: this.download, text: () => readText(blob) });
  });
  return downloads;
}

/** jsdom's Blob has no text(). */
function readText(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable"));
    reader.readAsText(blob);
  });
}
