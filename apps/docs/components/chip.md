# Chip

Метка выбранного значения, которую можно убрать.

<Example name="chip/Basic" />

Для статуса или счётчика возьмите [Badge](/components/badge).

## Установка

```ts
import { NuiChip } from '@numior/kit';
```

## Использование

Подберите цвет, заливку и размер чипа или добавьте кнопку удаления.

<Configurator name="NuiChip" />

## Примеры

### Фильтр с крестиком

Добавьте `removable` и уберите значение в обработчике `remove`.

<Example name="chip/Removable" />

### Иконки и своё содержимое

Добавьте иконку до текста пропом `icon` или после него пропом `iconEnd`, а своё содержимое — слотами `leading` и `trailing`.

<Example name="chip/Icons" />

## Доступность

Кнопка удаления подписана «Убрать». Если чипов несколько, добавьте в `removeLabel` название
значения, чтобы экранный диктор различал кнопки.

Tab доходит до кнопки удаления. С `:remove-tabbable="false"` Tab её пропускает, как в
[Combobox](/components/combobox), где чипы удаляет Backspace прямо из поля.

## API

<ApiReference name="NuiChip" />
