# Empty

A message in place of an empty list.

<Example name="empty/Basic" />

Put the reason in `title` and `description`, and the next step in the `actions` slot.

## Installation

```ts
import { NuiEmpty } from '@numior/kit';
```

## Usage

Change the size and the text or hide the icon.

<Configurator name="NuiEmpty" />

## Examples

### In a narrow space

Set `size="sm"`.

<Example name="empty/Compact" />

[List](/en/components/list) and [Tree](/en/components/tree) show such a placeholder on their own when
they are empty. So do [Select](/en/components/select), [Combobox](/en/components/combobox) and
[Command](/en/components/command).

## Accessibility

The title is a plain paragraph, so it does not break the heading order of the page. Screen
readers skip the icon: put the meaning into `title` or `description`.

## API

<ApiReference name="NuiEmpty" />
