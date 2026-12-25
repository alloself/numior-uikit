# Field

A label, a hint and an error around any control.

<Example name="field/Basic" />

Numior UI inputs take `label`, `description` and `error` themselves. Wrap a control in `NuiField` for
a label with markup, for several controls or for a control of your own.

## Installation

```ts
import { NuiField } from '@numior/kit';
```

## Usage

Add a hint and an error, or mark the field as required, disabled or read-only.

<Configurator name="NuiField" />

## Examples

### Link in the label

Pass markup into the `label`, `description` and `error` slots.

<Example name="field/Slots" />

### Several controls

Add `group` to put the controls under one label.

<Example name="field/Group" />

A screen reader names the group by its label, and `disabled` turns off every control in it.

### Error without a layout shift

Turn on `reserveError`.

<Example name="field/Reserve" />

The line under the control stays empty until the error comes. Set `reserveError` on `NuiForm`
to keep this room under every field of the form.

## Custom control

Link your own input to the field with [useFieldControl](/en/composables/field-control), and it
gets the label, the hint and the error.

Place the label, the hint and the error in your own markup with `NuiFieldLabel`,
`NuiFieldDescription` and `NuiFieldError`. They read the field from the nearest `NuiField` or
from one you create with `provideField` from `@numior/kit`.

## Accessibility

A click on the label focuses the control, and a screen reader reads the hint and the error
together with the field. These links are in the server markup already, before any script loads.

## API

<ApiReference :names="['NuiField', 'NuiFieldLabel', 'NuiFieldDescription', 'NuiFieldError']" />
