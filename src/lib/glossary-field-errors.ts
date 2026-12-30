import type { GlossaryFailure, GlossaryFieldErrors } from "@/lib/storage";

/** The message to show at each field when a glossary isn't saved. */
export function glossaryFieldErrors(
  failure: GlossaryFailure | undefined,
): GlossaryFieldErrors {
  switch (failure?.error) {
    case "invalid":
      return failure.fields;
    case "duplicate-name":
      return { name: "You already have a glossary with this name." };
    case "storage-failed":
    case undefined:
      return {};
  }
}
