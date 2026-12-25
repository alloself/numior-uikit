# Checkbox

A checkbox for a consent or a setting.

<Example name="checkbox/Basic" />

Pass the text in the default slot or in `label`. The hint and the error go to `description` and
`error`, as in a [Field](/en/components/field).

## Installation

```ts
import { NuiCheckbox, NuiCheckboxGroup } from '@numior/kit';
```

## Usage

Change the size, the states and the hint of the checkbox.

<Configurator name="NuiCheckbox" />

## Examples

### Several options

Pass the options to `NuiCheckboxGroup` in `options`.

<Example name="checkbox/Group" />

The checked values come to `v-model:values` as an array. An option with `disabled: true` cannot be
changed, and a checked one stays in the array.

### Checkboxes in a row

Set `orientation="horizontal"`.

<Example name="checkbox/Horizontal" />

Checkboxes that do not fit in the row wrap to the next one.

### Partial selection

Turn on `indeterminate` when only some items are checked.

<Example name="checkbox/Indeterminate" />

## Accessibility

The checkbox is a native `<input type="checkbox">`, so the keyboard and screen readers handle it
as usual. Tab reaches it, and its value goes into the form data. The group is a `<fieldset>`, and its
label is the `<legend>`.

<KeyboardReference name="NuiCheckbox" />

## API

<ApiReference :names="['NuiCheckbox', 'NuiCheckboxGroup']" />
