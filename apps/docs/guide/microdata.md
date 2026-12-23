# Микроразметка

Какую микроразметку schema.org компоненты Numior UI выдают сами и как описать свои данные.

## Хлебные крошки

Передайте `microdata` в `NuiBreadcrumbs`.

```vue
<template>
  <NuiBreadcrumbs :items="path" microdata />
</template>

<script setup lang="ts">
import { NuiBreadcrumbs, type NuiBreadcrumbItem } from '@numior/kit';

const path: NuiBreadcrumbItem[] = [
  { label: 'Каталог', href: '/catalog' },
  { label: 'Кресла', href: '/catalog/chairs' },
  { label: 'Кресло «Орион»' },
];
</script>
```

Список получает тип `BreadcrumbList`, а каждый шаг — тип `ListItem` с названием, ссылкой и
номером. У шага без ссылки остаются название и номер. Классы и разделители в примере опущены.

```html
<ol itemscope itemtype="https://schema.org/BreadcrumbList">
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <a href="/catalog" itemprop="item"><span itemprop="name">Каталог</span></a>
    <meta itemprop="position" content="1" />
  </li>
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <a href="/catalog/chairs" itemprop="item"><span itemprop="name">Кресла</span></a>
    <meta itemprop="position" content="2" />
  </li>
  <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
    <span itemprop="name">Кресло «Орион»</span>
    <meta itemprop="position" content="3" />
  </li>
</ol>
```

- Шаги, спрятанные в меню «…», остаются в разметке со своими номерами.
- В слоте `item` название и ссылку размечаете вы: добавьте `itemprop="name"` и
  `itemprop="item"`.
- Одного формата достаточно. Если страница уже выдаёт этот путь в JSON-LD, оставьте `microdata`
  выключенным.

## Всё приложение

Задайте ключ `microdata` в конфиге.

```ts
import { createApp } from 'vue';
import { createNuiConfig } from '@numior/kit';
import App from './App.vue';

createApp(App)
  .use(createNuiConfig({ microdata: true }))
  .mount('#app');
```

Теперь разметку выдаёт каждый компонент, который умеет это сам. Свойство компонента важнее
конфига: `:microdata="false"` выключает разметку в одном месте. В Nuxt задайте
`numior: { microdata: true }` в `nuxt.config.ts`.

Свой компонент узнаёт настройку через [useMicrodata](/composables/microdata).

## Свои данные

Напишите `itemscope`, `itemtype` и `itemprop` на теге компонента. Тип данных знает только
приложение, поэтому эту разметку компоненты не угадывают.

```vue
<template>
  <NuiCard itemscope itemtype="https://schema.org/Product">
    <NuiCardHeader>
      <NuiCardTitle itemprop="name">Кресло «Орион»</NuiCardTitle>
      <NuiCardDescription itemprop="description">
        Поворотное кресло с подлокотниками.
      </NuiCardDescription>
    </NuiCardHeader>
  </NuiCard>
</template>
```

Атрибуты попадают на корневой элемент компонента. Текст и картинку, которые компонент строит из
свойств, атрибутом не достать: передайте их через слот со своей разметкой.

## Элементы из массива

Передайте атрибуты в поле `attrs` элемента. У таблицы их возвращает функция `rowAttrs`.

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

const columns: NuiTableColumn<Person>[] = [{ key: 'name', label: 'Имя', value: 'name' }];
const people: Person[] = [{ id: 1, name: 'Анна Белова' }];

const markPerson = () => ({ itemscope: true, itemtype: 'https://schema.org/Person' });
</script>
```

Атрибуты из `attrs` ведут себя как написанные на теге элемента. Роль, состояние и свои классы
компонент ставит сам, и `attrs` их не заменяет.

| Компонент                                                              | Откуда атрибуты           | Куда попадают                                                                                  |
| ---------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------- |
| `NuiList`, `NuiSelect`, `NuiCombobox`, `NuiCommand`, `NuiSidebarGroup` | `attrs` пункта            | `class` и `style` — на строку пункта, остальные — на её ссылку или кнопку, а без них на строку |
| `NuiTree`                                                              | `attrs` узла              | Строка узла                                                                                    |
| `NuiStepper`                                                           | `attrs` шага              | `class` и `style` — на пункт шага, остальные — на его кнопку                                   |
| `NuiTabs`                                                              | `attrs` ссылки из `links` | Ссылка вкладки                                                                                 |
| `NuiAvatarGroup`                                                       | `attrs` аватара           | Корневой элемент аватара                                                                       |
| `NuiRadioGroup`, `NuiCheckboxGroup`                                    | `attrs` варианта          | `class` и `style` — на `<label>` варианта, остальные — на `<input>`                            |
| `NuiTable`                                                             | Функция `rowAttrs`        | `<tr>` строк тела и закреплённых строк                                                         |

Таблица с высотой и дерево с окном рисуют только видимые строки. Строк за пределами окна в
разметке страницы нет.

## Что размечает каждый компонент

### Выдаёт разметку сам

`NuiBreadcrumbs` выдаёт `BreadcrumbList`, когда включено `microdata`.

### Принимает ваши атрибуты

Атрибуты на теге этих компонентов попадают на элемент из таблицы.

| Компонент                                                                                                           | Элемент                                                                                     |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `NuiCard`, `NuiCardHeader`, `NuiCardTitle`, `NuiCardDescription`, `NuiCardContent`, `NuiCardFooter`, `NuiCardMedia` | Корневой элемент каждой части. Ссылку карточки и `<img>` из `src` размечайте в слоте        |
| `NuiAvatar`, `NuiAvatarGroup`                                                                                       | Корневой элемент. До `<img>` внутри атрибуты не доходят                                     |
| `NuiBadge`, `NuiChip`, `NuiLink`, `NuiCode`                                                                         | Корневой элемент                                                                            |
| `NuiAccordion`, `NuiAccordionItem`, `NuiCollapsible`                                                                | Корневой элемент. Вопрос и ответ размечайте в слотах                                        |
| `NuiList`, `NuiTree`                                                                                                | Корневой элемент вокруг списка                                                              |
| `NuiListItem`, `NuiSidebarItem`, `NuiSidebarSub`                                                                    | `class` и `style` — на `<li>`, остальные — на ссылку или кнопку пункта, а без них на `<li>` |
| `NuiStepper`, `NuiStepperStep`                                                                                      | `<nav>` у списка шагов и `<li>` у шага                                                      |
| `NuiTabs`, `NuiTabPanel`                                                                                            | Корневой элемент и панель                                                                   |
| `NuiToc`, `NuiSidebarContent`, `NuiSidebarGroup`                                                                    | Корневой элемент                                                                            |
| `NuiTable`                                                                                                          | Корневой элемент вокруг `<table>`. Ячейки размечайте в слотах `cell-*`                      |
| `NuiChart`                                                                                                          | `<figure>`                                                                                  |
| `NuiContent`, `NuiContentTable`, `NuiContentCode`, `NuiContentImage`, `NuiContentFile`, `NuiContentEmbed`           | Корневой элемент                                                                            |

### Не размечается

Контролы форм, оверлеи, каркас страницы и редакторы микроразметку не выдают. Атрибуты на их теге
попадают на элемент по обычным правилам компонента.

- Действия и мелкие элементы: `NuiButton`, `NuiButtonGroup`, `NuiToggleGroup`, `NuiIcon`,
  `NuiKbd`, `NuiSeparator`, `NuiSkipLink`, `NuiSplitter`, `NuiPagination`.
- Поля: `NuiField`, `NuiFieldFrame`, `NuiFieldLabel`, `NuiFieldDescription`, `NuiFieldError`,
  `NuiInput`, `NuiTextarea`, `NuiNumberField`, `NuiTimeField`, `NuiOtpField`, `NuiUpload`,
  `NuiCheckbox`, `NuiCheckboxGroup`, `NuiRadio`, `NuiRadioGroup`, `NuiSwitch`, `NuiSelect`,
  `NuiCombobox`, `NuiCalendar`, `NuiDatePicker`, `NuiDateRangePicker`.
- Формы: `NuiForm`, `NuiFormField`, `NuiFieldArray`, `NuiSmartForm`.
- Оверлеи и меню: `NuiDialog`, `NuiDrawer`, `NuiPopover`, `NuiTooltip`, `NuiCommand`,
  `NuiCommandDialog`, `NuiMenu`, `NuiMenuItem`, `NuiMenuCheckboxItem`, `NuiMenuRadioGroup`,
  `NuiMenuRadioItem`, `NuiMenuSeparator`, `NuiMenuLabel`, `NuiMenuSub`.
- Каркас страницы: `NuiLayout`, `NuiAppBar`, `NuiSidebar`, `NuiSidebarHeader`,
  `NuiSidebarFooter`, `NuiSidebarTrigger`, `NuiTabList`, `NuiTab`.
- Состояния: `NuiToaster`, `NuiToast`, `NuiBanner`, `NuiProgress`, `NuiSkeleton`, `NuiEmpty`.
- Редакторы и совместная работа: `NuiEditor`, `NuiSpreadsheet`, `NuiTablePeers`,
  `NuiCollabCarets`, `NuiCollabFailure`, `NuiCollabPresence`, `NuiCollabReport`,
  `NuiEditorCommentPopover`, `NuiEditorComments`, `NuiEditorHistory`.
