# Card

Рамка для одного объекта, например заказа или клиента.

<Example name="card/Basic" />

## Установка

```ts
import { NuiCard, NuiCardContent, NuiCardHeader, NuiCardTitle } from '@numior/kit';
```

## Использование

Поменяйте вид и отступы.

<Configurator name="NuiCard" />

## Анатомия

| Часть                | Что внутри                                              |
| -------------------- | ------------------------------------------------------- |
| `NuiCard`            | Рамка с отступами, ссылка или кнопка                    |
| `NuiCardHeader`      | Заголовок с описанием и кнопки справа в слоте `actions` |
| `NuiCardTitle`       | Заголовок, по умолчанию `<h3>`                          |
| `NuiCardDescription` | Приглушённая строка под заголовком                      |
| `NuiCardContent`     | Основной текст                                          |
| `NuiCardFooter`      | Кнопки внизу                                            |
| `NuiCardMedia`       | Картинка от края до края с заданными пропорциями        |

## Примеры

### Картинка

Положите `NuiCardMedia` первой частью и задайте `aspect`.

<Example name="card/Media" />

### Карточка-ссылка

Передайте `href` или `to`.

<Example name="card/Link" />

Кнопки внутри карточки нажимаются отдельно и ссылку не открывают.

### Карточка-кнопка

Добавьте `interactive` и слушайте `click`.

<Example name="card/Interactive" />

Событие `click` приходит только от клика по самой карточке: кнопки и ссылки внутри неё нажимаются
отдельно.

### Загрузка

Добавьте `loading`.

<Example name="card/Loading" />

Каждая заглушка занимает высоту строки текста, поэтому шапка не меняет высоту, когда данные
загрузятся.

### Шапка без частей

Передайте `title` и `description`.

<Example name="card/Props" />

## Доступность

Карточке-ссылке и карточке-кнопке нужен заголовок: `NuiCardTitle` или свойство `title`.
Экранный диктор называет ссылку или кнопку по этому заголовку, а не по всему тексту карточки.
Рамка фокуса обводит карточку целиком.

Карточка с `loading` помечена `aria-busy`: диктор узнаёт, что её содержимое ещё загружается.

<KeyboardReference name="NuiCard" />

## API

<ApiReference
  :names="[
    'NuiCard',
    'NuiCardHeader',
    'NuiCardTitle',
    'NuiCardDescription',
    'NuiCardContent',
    'NuiCardFooter',
    'NuiCardMedia',
  ]"
/>
