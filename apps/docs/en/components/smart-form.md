# Smart form

A form that `NuiSmartForm` builds from a list of fields together with labels, errors, a grid and
a submit button.

<Example name="smart-form/Customer" />

## Installation

```ts
import { NuiSmartForm, formConfig, useForm } from '@numior/kit/forms';
```

## When to use it

Use Smart form when the form is made of plain "label, control, error" rows:

- routine forms, such as a customer card, profile settings or list filters;
- forms whose description comes from the server as JSON, such as questionnaires from an admin;
- forms with conditional fields, repeatable groups and steps.

For a custom layout, your own blocks between fields or a field that does not fit the grid, use a
[plain form](/en/components/form). It is built from `NuiForm` and `NuiFormField`. Both run on the
same `useForm`, so validation and submission stay the same when a form moves from one to the other.

## How it works

The form has three parts:

- `useForm<Values>()` keeps the values, the validation and the submission;
- `formConfig<Values>()` gives the `field`, `section`, `array` and `group` functions that describe
  the fields;
- `NuiSmartForm` takes the form in `form` and the description in `fields` and renders them.

```vue
<template>
  <NuiSmartForm :form="form" :fields="fields" submit-label="Save" />
</template>

<script setup lang="ts">
import { NuiInput } from '@numior/kit';
import { NuiSmartForm, email, formConfig, required, useForm } from '@numior/kit/forms';

interface Profile {
  name: string;
  email: string;
}

const { field } = formConfig<Profile>();

const fields = [
  field('name', NuiInput, { label: 'Name', rules: [required()] }),
  field('email', NuiInput, { label: 'Email', rules: [required(), email()] }),
];

const form = useForm<Profile>({
  initialValues: { name: '', email: '' },
  onSubmit: (_values, { snapshot }) => saveProfile(snapshot),
});
</script>
```

## Working with useForm

`NuiSmartForm` only renders the form, which lives in `useForm`. Values, errors, submission and
reset work as in the [plain form](/en/components/form#submission). `onSubmit` gets the values
without the hidden fields, and `form.submit()` submits the form from code.

A Zod, Valibot or ArkType schema and the `useForm({ rules })` rules check the fields together
with the `rules` of each field. Server errors passed to `setErrors` from `onSubmit` show under
their fields, and errors without a field go to the block above the form.

## Examples

### Form in steps

Pass `steps` instead of `fields`.

<Example name="smart-form/Wizard" />

The Next button checks the fields of the open step and moves on only when they pass. A click on
the stepper returns to a finished step, and `v-model:step` holds the open step.

The button on the last step submits the whole form, and when a field on another step fails, that
step opens. A step with `when: (values) => …` shows while the condition returns `true`.

A screen reader announces each new step, such as "Step 2 of 3: Delivery".

### Filters in a row

Add `inline`.

<Example name="smart-form/Inline" />

The fields take the width of their content and wrap to the next line when the row runs out of
room. Set `inline="grow"` to stretch them to the full width.

## Configuration

`field('email', Component, options)` describes a field: the key of the value in the form, the
component and the options. The options repeat the props of `NuiFormField`, such as `label`,
`description`, `required` and `rules`, and add `props`, `when`, `area` and `model`. `props` goes to
the component and takes an object or a function of the form values when they depend on other fields.

TypeScript infers the value type from the key and checks it against the component
model. When the component keeps its value in a named model in place of `v-model`, name it:
`model: 'values'`. Set `group: true` for a set of controls, such as radios, and the label becomes
the legend of the group.

`section({ title, layout, fields })` renders a group of fields under one title, with an optional
`description`. `array('contacts', { newRow, fields })` renders a repeatable group with the
`min`, `max` and `reorderable` of `NuiFieldArray`. A separate `formConfig<Row>()` describes the
fields of one row.

`group('address', fields)` describes the fields of a nested object with fields from
`formConfig<Address>()`. When the object may be missing, pass a function with its empty value as the
third argument.

One field describes a list of plain values, such as `tags: string[]`. Its control edits the whole
list: `field('tags', NuiCombobox, { model: 'values', props: { multiple: true, options } })`.

## Conditions and layout

A field, a section or a group shows while its `when(values, row)` returns `true`. In a repeatable
group, `when` gets the values of its row and the row itself. A hidden field is neither validated nor
submitted, but its value is kept and comes back with the field.

Set `layout` on the form, a section, a step or the rows of a group. It is written like the CSS
`grid-template-areas` property, such as `'"name email" "company company"'`. An area is named after
the field path with dots replaced by hyphens, such as `address-city`, or after its `area` option.

A section takes its `name` or `area` as the area name, and inside a repeatable group the path
counts from the row. A layout row whose fields are all hidden disappears, so a field that takes a
whole row leaves no gap when hidden.

When the form is narrower than `36rem`, the fields stack in one column, so the same form fits a
dialog and a phone.

## From JSON

`parseFormConfig(json, { controls })` builds the configuration from JSON, with the components
from a control set, such as `kitControls` from `@numior/kit/controls`.

```ts
import { kitControls } from '@numior/kit/controls';
import { FormConfigResultKind, parseFormConfig } from '@numior/kit/forms';

const parsed = parseFormConfig(await response.json(), { controls: kitControls });

if (parsed.kind === FormConfigResultKind.Ok) {
  fields.value = parsed.fields;
} else {
  report(parsed.issues);
}
```

A description sent by the server looks like this:

```json
[
  {
    "kind": "field",
    "type": "text",
    "name": "name",
    "label": "Name",
    "rules": [{ "rule": "required" }]
  },
  {
    "kind": "field",
    "type": "text",
    "name": "company",
    "label": "Company",
    "when": { "path": "kind", "equals": "company" }
  }
]
```

Each entry has a `kind` of `field`, `section` or `array`. A field names its component with a string
`type` from the set and its value with a `name` path, such as `address.city`. Sections and
repeatable groups list their own `fields`.

A field also takes `props`, `rules` and a `when` condition. The rules are `required`, `email`,
`min`, `max` and `pattern`, written as objects such as `{ "rule": "min", "limit": 2 }`. A
condition is `{ "path": "kind", "equals": "company" }` or
`{ "path": "delivery", "in": ["courier", "post"] }`.

The component from the set checks its own `props`. An unknown `type`, rejected `props` or an entry
of the wrong shape give a list of `issues` in place of the fields. Each issue has a `code` and a
`path`, such as `fields.2.type`.

A `pattern` rule whose `source` is not a regular expression is reported in `issues` too. The path
leads to the rule itself, such as `fields.0.rules.1`.

`formConfig({ controls }).control('country', 'select', { props })` takes a component from
the set by key, and TypeScript knows the types of its `props`. Values of JSON fields are typed
`unknown`, because the configuration that arrives decides their shape. The
[useControls](/en/composables/controls) page shows how to build a control set.

## Slots

A slot named after a field path fills the component, such as the radios of a group or the label
of a checkbox. Inside a repeatable group the slot name skips the row number, such as
`contacts.phone`. The slot gets `error`, `invalid`, `touched` and `pending`, and inside a group
also `row`.

A slot named `path:after`, such as `email:after`, adds content under the field and gets `row`
too. The `form-errors` slot replaces the error block above the fields and gets `errors`.

The `actions` slot replaces the form buttons. It gets `submit`, `reset`, `pending` and `dirty`,
and in a wizard also `step`, `first`, `last` and `back`.

## API

<ApiReference name="NuiSmartForm" />
