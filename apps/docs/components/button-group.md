# Button group

Кнопки действий, склеенные в одну панель.

<Example name="button-group/Basic" />

Положите в группу `NuiButton` любого вида. Группа скругляет только внешние углы и сводит соседние
рамки в одну.

## Установка

```ts
import { NuiButtonGroup } from '@numior/kit';
```

## Примеры

### Кнопка с меню

Поставьте рядом основное действие и кнопку со стрелкой.

<Example name="button-group/Split" />

Стрелке нужна подпись в `aria-label`, потому что на ней нет текста.

### Столбец

Добавьте `orientation="vertical"`.

<Example name="button-group/Vertical" />

Кнопки встают друг под другом, а по группе ходят стрелки вверх и вниз.

## Доступность

Группа получает роль `toolbar` и имя из `label`. Tab попадает только на одну кнопку группы, а по
остальным ходят стрелки.

Отключённые кнопки стрелки пропускают. Когда фокус уходит из группы, следующий Tab приводит на
первую доступную кнопку.

<KeyboardReference name="NuiButtonGroup" />

## API

<ApiReference name="NuiButtonGroup" />
