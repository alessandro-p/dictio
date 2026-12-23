import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

type FormValues = { name?: string; first?: string; destination?: string };

export async function fillNewGlossary(user: UserEvent, values: FormValues) {
  const name = screen.getByLabelText("Name");
  await user.clear(name);
  if (values.name) await user.type(name, values.name);
  if (values.first)
    await user.selectOptions(
      screen.getByLabelText("First language"),
      values.first,
    );
  if (values.destination)
    await user.selectOptions(
      screen.getByLabelText("Destination language"),
      values.destination,
    );
}

export async function submitNewGlossary(user: UserEvent, values: FormValues) {
  await fillNewGlossary(user, values);
  await user.click(screen.getByRole("button", { name: "Create glossary" }));
}

/** The names of the glossaries home lists, in order. */
export function glossaryNames() {
  return screen
    .queryAllByRole("listitem")
    .map((card) => within(card).getByRole("heading").textContent);
}
