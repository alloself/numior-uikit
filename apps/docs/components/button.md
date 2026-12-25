# Button

Кнопка для действий на странице.

<Example name="button/Basic" />

## Установка

```ts
import { NuiButton } from '@numior/kit';
```

## Использование

Подберите вид, цвет и размер кнопки.

<Configurator name="NuiButton" />

## Примеры

### Загрузка

Включите `loading`, пока идёт запрос.

<Example name="button/Loading" />

Ширина кнопки не меняется, фокус остаётся на ней, а нажатия не срабатывают до конца загрузки.

### Иконка

Передайте имя иконки в `icon` или `iconEnd`.

<Example name="button/WithIcon" />

### Только иконка

Подпишите кнопку без текста через `aria-label`.

<Example name="button/IconOnly" />

Кнопке внутри поля, например «Показать пароль», задайте `variant="plain"`: у неё нет фона, а
приглушённая иконка при наведении берёт цвет текста.

### Круглые края

Задайте `round`, и иконка из `icon` встанет на одинаковом расстоянии от края и от верха кнопки.

<Example name="button/Round" />

### Кнопка в тексте

Задайте `size="inline"`, и кнопка возьмёт размер у текста вокруг.

<Example name="button/Inline" />

### Кнопка-ссылка

Передайте `href` или `to`; ссылку в тексте оформляйте через [Link](/components/link).

<Example name="button/Link" />

## Доступность

Кнопка остаётся нативным `<button>`, а ссылка — `<a>`, поэтому клавиатура и экранные дикторы
работают с ними как обычно. Во время загрузки кнопка получает `aria-busy` и не выпадает из
порядка табуляции.

<KeyboardReference name="NuiButton" />

## API

<ApiReference name="NuiButton" />
