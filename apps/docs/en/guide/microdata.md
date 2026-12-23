# Microdata

Which schema.org microdata Numior UI components emit themselves and how to describe your own data.

## Breadcrumbs

Pass `microdata` to `NuiBreadcrumbs`.

```vue
<template>
  <NuiBreadcrumbs :items="path" microdata />
</template>

<script setup lang="ts">
import { NuiBreadcrumbs, type NuiBreadcrumbItem } from '@numior/kit';

const path: NuiBreadcrumbItem[] = [
  { label: 'Catalog', href: '/catalog' },
  { label: 'Chairs', href: '/catalog/chairs' },
  { label: 'Orion chair' },
];
</script>
```

The list gets the `BreadcrumbList` type, and each step the `ListItem` type with a name, a link
and a number. A step without a link keeps the name and the number. Classes and separators are
left out of the example.

```html
<ol itemscope itemtype="https://schema.org/BreadcrumbList">
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <a href="/catalog" itemprop="item"><span itemprop="name">Catalog</span></a>
    <meta itemprop="position" content="1" />
  </li>
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <a href="/catalog/chairs" itemprop="item"><span itemprop="name">Chairs</span></a>
    <meta itemprop="position" content="2" />
  </li>
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <span itemprop="name">Orion chair</span>
    <meta itemprop="position" content="3" />
  </li>
</ol>
```

- Steps hidden in the "…" menu stay in the markup with their numbers.
- In the `item` slot you mark the name and the link yourself: add `itemprop="name"` and
  `itemprop="item"`.
- One format is enough. If the page already emits this path in JSON-LD, leave `microdata`
  off.

## The whole app

Set the `microdata` key in the config.

```ts
import { createApp } from 'vue';
import { createNuiConfig } from '@numior/kit';
import App from './App.vue';

createApp(App)
  .use(createNuiConfig({ microdata: true }))
  .mount('#app');
```

Now every component that can emit the markup itself does so. The component prop wins over the
config: `:microdata="false"` turns the markup off in one place. In Nuxt, set
`numior: { microdata: true }` in `nuxt.config.ts`.

Your own component reads the setting through [useMicrodata](/en/composables/microdata).

## Your own data

Write `itemscope`, `itemtype` and `itemprop` on the component tag. Only the app knows the type
of its data, so components do not guess this markup.

```vue
<template>
  <NuiCard itemscope itemtype="https://schema.org/Product">
    <NuiCardHeader>
      <NuiCardTitle itemprop="name">Orion chair</NuiCardTitle>
      <NuiCardDescription itemprop="description">
        A swivel chair with armrests.
      </NuiCardDescription>
    </NuiCardHeader>
  </NuiCard>
</template>
```

The attributes land on the root element of the component. An attribute cannot reach a text or
an image that the component builds from props: pass them through a slot with your own markup.

## Items of an array

Pass the attributes in the `attrs` field of an item. For a table, the `rowAttrs` function returns
them.

```vue
<template>
  <NuiTable :columns="columns" :rows="people" :row-attrs="markPerson">
    <template #cell-name="{ text }">
      <span itemprop="name">{{ text }}</span>
    </template>
  </NuiTable>
</template>

<script setup lang="ts">
import { NuiTable, type NuiTableColumn } from '@numior/kit/table';

interface Person {
  id: number;
  name: string;
}

const columns: NuiTableColumn<Person>[] = [{ key: 'name', label: 'Name', value: 'name' }];
const people: Person[] = [{ id: 1, name: 'Anna Belova' }];

const markPerson = () => ({ itemscope: true, itemtype: 'https://schema.org/Person' });
</script>
```

Attributes from `attrs` behave as if written on the tag of the item. The component sets the
role, the state and its own classes itself, and `attrs` cannot change them.

| Component                                                              | Source of the attributes       | Where they land                                                                             |
| ---------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------- |
| `NuiList`, `NuiSelect`, `NuiCombobox`, `NuiCommand`, `NuiSidebarGroup` | `attrs` of an item             | `class` and `style` on the row of the item, the rest on its link or button, else on the row |
| `NuiTree`                                                              | `attrs` of a node              | The row of the node                                                                         |
| `NuiStepper`                                                           | `attrs` of a step              | `class` and `style` on the step item, the rest on its button                                |
| `NuiTabs`                                                              | `attrs` of a link from `links` | The tab link                                                                                |
| `NuiAvatarGroup`                                                       | `attrs` of an avatar           | The root element of the avatar                                                              |
| `NuiRadioGroup`, `NuiCheckboxGroup`                                    | `attrs` of an option           | `class` and `style` on the `<label>` of the option, the rest on the `<input>`               |
| `NuiTable`                                                             | The `rowAttrs` function        | The `<tr>` of body rows and pinned rows                                                     |

A table with a height and a windowed tree draw only the visible rows. Rows outside the window
are not in the page markup.

## What each component marks up

### Emits the markup itself

`NuiBreadcrumbs` emits `BreadcrumbList` when `microdata` is on.

### Takes your attributes

Attributes on the tag of these components land on the element from the table.

| Component                                                                                                           | Element                                                                                           |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `NuiCard`, `NuiCardHeader`, `NuiCardTitle`, `NuiCardDescription`, `NuiCardContent`, `NuiCardFooter`, `NuiCardMedia` | The root element of each part. Mark the card link and the `<img>` from `src` in a slot            |
| `NuiAvatar`, `NuiAvatarGroup`                                                                                       | The root element. The attributes do not reach the `<img>` inside                                  |
| `NuiBadge`, `NuiChip`, `NuiLink`, `NuiCode`                                                                         | The root element                                                                                  |
| `NuiAccordion`, `NuiAccordionItem`, `NuiCollapsible`                                                                | The root element. Mark the question and the answer in slots                                       |
| `NuiList`, `NuiTree`                                                                                                | The root element around the list                                                                  |
| `NuiListItem`, `NuiSidebarItem`, `NuiSidebarSub`                                                                    | `class` and `style` on the `<li>`, the rest on the link or button of the item, else on the `<li>` |
| `NuiStepper`, `NuiStepperStep`                                                                                      | The `<nav>` of the step list and the `<li>` of a step                                             |
| `NuiTabs`, `NuiTabPanel`                                                                                            | The root element and the panel                                                                    |
| `NuiToc`, `NuiSidebarContent`, `NuiSidebarGroup`                                                                    | The root element                                                                                  |
| `NuiTable`                                                                                                          | The root element around the `<table>`. Mark the cells in the `cell-*` slots                       |
| `NuiChart`                                                                                                          | The `<figure>`                                                                                    |
| `NuiContent`, `NuiContentTable`, `NuiContentCode`, `NuiContentImage`, `NuiContentFile`, `NuiContentEmbed`           | The root element                                                                                  |

### Not marked up

Form controls, overlays, the page frame and editors emit no microdata. Attributes on their tag
land on an element by the usual rules of the component.

- Actions and small elements: `NuiButton`, `NuiButtonGroup`, `NuiToggleGroup`, `NuiIcon`,
  `NuiKbd`, `NuiSeparator`, `NuiSkipLink`, `NuiSplitter`, `NuiPagination`.
- Fields: `NuiField`, `NuiFieldFrame`, `NuiFieldLabel`, `NuiFieldDescription`, `NuiFieldError`,
  `NuiInput`, `NuiTextarea`, `NuiNumberField`, `NuiTimeField`, `NuiOtpField`, `NuiUpload`,
  `NuiCheckbox`, `NuiCheckboxGroup`, `NuiRadio`, `NuiRadioGroup`, `NuiSwitch`, `NuiSelect`,
  `NuiCombobox`, `NuiCalendar`, `NuiDatePicker`, `NuiDateRangePicker`.
- Forms: `NuiForm`, `NuiFormField`, `NuiFieldArray`, `NuiSmartForm`.
- Overlays and menus: `NuiDialog`, `NuiDrawer`, `NuiPopover`, `NuiTooltip`, `NuiCommand`,
  `NuiCommandDialog`, `NuiMenu`, `NuiMenuItem`, `NuiMenuCheckboxItem`, `NuiMenuRadioGroup`,
  `NuiMenuRadioItem`, `NuiMenuSeparator`, `NuiMenuLabel`, `NuiMenuSub`.
- Page frame: `NuiLayout`, `NuiAppBar`, `NuiSidebar`, `NuiSidebarHeader`, `NuiSidebarFooter`,
  `NuiSidebarTrigger`, `NuiTabList`, `NuiTab`.
- States: `NuiToaster`, `NuiToast`, `NuiBanner`, `NuiProgress`, `NuiSkeleton`, `NuiEmpty`.
- Editors and collaboration: `NuiEditor`, `NuiSpreadsheet`, `NuiTablePeers`, `NuiCollabCarets`,
  `NuiCollabFailure`, `NuiCollabPresence`, `NuiCollabReport`, `NuiEditorCommentPopover`,
  `NuiEditorComments`, `NuiEditorHistory`.
