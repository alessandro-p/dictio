"use client";

import { use } from "react";
import { browser } from "react-dom";

import { Field, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { setTheme, useTheme, type Theme } from "@/lib/use-theme";

const CHOICES: { theme: Theme; name: string }[] = [
  { theme: "light", name: "Light" },
  { theme: "dark", name: "Dark" },
  { theme: "device", name: "Match device" },
];

export function Appearance({ labelledBy }: { labelledBy: string }) {
  use(browser("The theme is stored in this browser's localStorage."));

  return (
    <RadioGroup
      aria-labelledby={labelledBy}
      value={useTheme()}
      onValueChange={setTheme}
    >
      {CHOICES.map(({ theme, name }) => (
        // As tall as the skeleton's, so that the sections below stay put.
        <FieldLabel key={theme} className="min-h-11 justify-center">
          <Field orientation="horizontal">
            <RadioGroupItem value={theme} />
            <FieldTitle>{name}</FieldTitle>
          </Field>
        </FieldLabel>
      ))}
    </RadioGroup>
  );
}
