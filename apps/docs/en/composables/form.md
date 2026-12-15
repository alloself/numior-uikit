# useForm

`useForm(options)` creates an `@numior/kit/forms` form: the initial values, a schema or validation
rules and the submit handler. Use it with `NuiForm` or with your own markup.

`useField` connects a single field to the form, and `useFieldArray` a list of repeated field
groups, both without `NuiFormField`. `useFormContext` returns the form passed with
`provideForm`.

<Example name="form/Lines" />

## Signature

<SignatureReference :names="['useForm', 'UseFormOptions', 'FormContext', 'useField', 'UseFieldOptions', 'FormField', 'useFieldArray', 'UseFieldArrayOptions', 'FieldArray', 'useFormContext']" />

## Usage

```ts
import { required, useField, useForm } from '@numior/kit/forms';

interface Subscription {
  email: string;
}

const form = useForm<Subscription>({
  initialValues: { email: '' },
  rules: { email: [required()] },
  onSubmit: (_values, { snapshot }) => api.subscribe(snapshot),
});

const email = useField('email', { form });
```

Name the type of the values yourself: from `{ book: null, tags: [] }` TypeScript infers only
`null` and an empty list.

`email.value` is the value of the field, and `email.setValue(value)` changes it.

`email.binding` holds `modelValue`, `onUpdate:modelValue` and `onBlur`: pass it to the control
with `v-bind`. `email.errorMessage` is the first error of the field. `email.meta.touched` is
`true` once the field has lost focus, and `email.meta.dirty` once the value has changed.

### Key or path

A field is named by the key of its level: `useField('email', { form })`. A branch of the form gives
the keys of the next level:

- `form.at('address')` is a nested object;
- `form.at('shipping', () => ({ city: '', zip: '' }))` is an object that may be missing: the second
  argument returns its empty value;
- `row.form` is a row of `useFieldArray`;
- `form.at('payment').narrow((value) => value.kind === 'card', () => ({ kind: 'card', number: '' }))`
  is one variant of a union and its empty value.

The form methods and the rules of `useForm({ rules })` take a path from the root: `'address.city'`,
`'lines.0.sku'`. A key with a dot inside goes in brackets: `'["utm.source"]'`.

### Form methods

| Method or property               | What it does                                              |
| -------------------------------- | --------------------------------------------------------- |
| `values`                         | the current values, read-only                             |
| `setFieldValue(path, value)`     | changes one value                                         |
| `setValues(values)`              | changes several values at once                            |
| `validate({ paths, silent })`    | checks the form or some of its fields                     |
| `setFieldError`, `setErrors`     | show errors under fields                                  |
| `isFieldDirty`, `isFieldTouched` | tell whether a field has changed and whether it had focus |
| `focusField(path)`               | moves focus to a field                                    |
| `submit()`, `resetForm()`        | submit the form and restore the initial values            |

`form.meta.value.valid` is `true` when the values pass validation, even before any error is shown.
`validating` is `true` while async checks run, and `pending` while the form submits.

Form components and validation are described on the [Form](/en/components/form) and
[Forms validation](/en/guide/forms-validation) pages.
