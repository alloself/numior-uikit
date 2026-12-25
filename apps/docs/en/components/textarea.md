# Textarea

A field for text that takes several lines.

<Example name="textarea/Basic" />

Set the height in lines with `rows`. The label, the hint and the error work as described on the
[Field](/en/components/field) page.

## Installation

```ts
import { NuiTextarea } from '@numior/kit';
```

## Usage

Change the number of rows and the states of the field.

<Configurator name="NuiTextarea" />

## Examples

### Resizable field

Pick the direction in `resize`.

<Example name="textarea/Resize" />

By default only the height changes, and `none` fixes the size.

### Model after typing

Add the `.lazy` modifier.

<Example name="textarea/Lazy" />

While text is typed through an input method editor, the model does not change: the value reaches
it when the composition ends.

The text reaches the model when the user leaves the field, and `.trim` drops the spaces and the
empty lines at both ends.

## Accessibility

The field is a native `<textarea>`, and attributes, classes and event handlers go straight to it.
The label is linked to it through `for`, and the hint and the error text through `aria-describedby`.
A screen reader reads them together with the field.

## API

<ApiReference name="NuiTextarea" />
