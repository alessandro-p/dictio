import { FormField } from "@/components/form-field";
import { glossaryLanguages } from "@/components/glossary-summary";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Glossary } from "@/lib/storage";

export function GlossarySettings({ glossary }: { glossary: Glossary }) {
  return (
    <FieldGroup>
      <FormField label="Name" error={undefined}>
        {(field) => (
          <Input
            name="name"
            autoComplete="off"
            defaultValue={glossary.name}
            {...field}
          />
        )}
      </FormField>
      <Field>
        <FieldTitle>Languages</FieldTitle>
        <p>{glossaryLanguages(glossary)}</p>
        <FieldDescription>
          A glossary&apos;s languages can&apos;t be changed once it&apos;s
          created.
        </FieldDescription>
      </Field>
    </FieldGroup>
  );
}
