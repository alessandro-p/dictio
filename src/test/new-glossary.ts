import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

type FormValues = { name?: string; first?: string; destination?: string };

/** Home's + button. Once there are glossaries, it opens a menu. */
export function findPlusButton() {
  return screen.findByRole("button", { name: /^(New glossary|Add)$/ });
}

/** Opens the New glossary sheet from home's + button. */
export async function openNewGlossary(user: UserEvent) {
  const plus = await findPlusButton();
  await user.click(plus);
  if (plus.getAttribute("aria-haspopup") === "menu") {
    await user.click(
      await screen.findByRole("menuitem", { name: "New glossary" }),
    );
  }
  return screen.findByRole("dialog", { name: "New glossary" });
}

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

/** Creates a glossary from home, as a person does. */
export async function addGlossary(
  user: UserEvent,
  values: Required<FormValues>,
) {
  await openNewGlossary(user);
  await submitNewGlossary(user, values);
}

/** The names of the glossaries home lists, in order. None while a sheet is open. */
export function glossaryNames() {
  return screen
    .queryAllByRole("listitem")
    .map((card) => within(card).getByRole("heading").textContent);
}
