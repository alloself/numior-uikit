# Графики

График строится из одного объекта с категориями и сериями.

<Example name="charts/Revenue" />

Наведите на столбец или пройдите по столбцам стрелками — значение покажет подсказка.

## Установка

```ts
import { NuiChart } from '@numior/kit/charts';
```

Цвета серий берутся из токенов `--color-chart-1`…`--color-chart-8`, поэтому графики перекрашиваются вместе с темой.

## Описание графика

Передайте в `spec` вид графика, категории и серии значений:

```ts
import type { ChartSpec } from '@numior/kit/charts';

const revenue: ChartSpec = {
  kind: 'column',
  categories: { kind: 'text', labels: ['Апрель', 'Май', 'Июнь'] },
  series: [{ id: 'revenue', name: 'Выручка, ₽', values: [3_508_600, null, 3_287_600] }],
};
```

В серии по одному значению на каждую категорию, в том же порядке. Если значения нет, передайте `null`: столбца на этом месте не будет, линия прервётся, а в подсказке появится прочерк.

## Примеры

### Сравнение серий

Передайте несколько серий.

<Example name="charts/Compare" />

### Серии в стопке

Задайте `stacking`.

<Example name="charts/Stacked" />

Со значением `percent` каждый столбец занимает всю высоту, и видно, как меняются доли статусов. Линии и области складываются так же.

### Столбцы и линия

Задайте серии свой вид в `mark`, а для второй шкалы — `axis: 'secondary'`.

<Example name="charts/Mixed" />

Вторая шкала стоит с другой стороны графика. Подпись, границы и сетку ей задаёт `secondaryAxis`. Свой вид и шкалу принимают серии графиков `column`, `line` и `area`.

В стопку складываются серии того вида, что указан в `kind`, на каждой шкале отдельно. При `stacking: 'percent'` линию на той же шкале задавайте долями от 0 до 1. Если рядом с линией есть столбцы, даты стоят через равные промежутки.

### Горизонтальные столбцы

Возьмите `kind: 'bar'`, если подписи категорий длинные.

<Example name="charts/Bars" />

### Динамика

Передайте даты в категориях `{ kind: 'time' }`.

<Example name="charts/Trend" />

Даты передаются числами, как их возвращает `Date.parse`. Ось подписывает их по UTC, а вид подписи зависит от шага между датами: от секунд до лет. Чтобы закрасить место под линией, возьмите `kind: 'area'`.

### Линия через пустые дни

Задайте `gaps: 'connect'`.

<Example name="charts/Gaps" />

В дни без заказов суммы на один заказ нет, и в серии стоит `null`. По умолчанию линия на таком дне прерывается, а с `connect` пропуск закрывает пунктир.

### Доли

Возьмите `kind: 'doughnut'`.

<Example name="charts/Shares" />

Подсказка показывает значение вместе с его долей. Цвет сектора задаёт категория, поэтому легенда перечисляет категории. Круг `pie` рисует только первую серию, а кольцо показывает серии вложенными кольцами.

### Связь двух величин

Возьмите `kind: 'scatter'` и передайте числа в категориях `{ kind: 'number' }`.

<Example name="charts/Scatter" />

Категории задают место точки по горизонтали, а значения серий — по вертикали. Если точки серий стоят на разных местах, передайте каждой свои числа в `x`, а категории оставьте пустыми: `{ kind: 'number', values: [] }`.

Подпишите оси в `categoryAxis.title` и `valueAxis.title`: эти же названия подсказка ставит рядом со значениями точки.

### Выбор значения

Свяжите `v-model:selected`.

<Example name="charts/Selection" />

Клик или Enter выбирает столбец, и остальные столбцы бледнеют. Повторный клик или Enter снимает выбор, и в модели оказывается `null`.

### Своя подсказка

Опишите содержимое в слоте `tooltip`.

<Example name="charts/Tooltip" />

По индексу категории из `hit` найдите свои данные, а заголовок возьмите из `content`. Экранный диктор по-прежнему объявляет встроенный текст с категорией и значениями серий.

### График во всю карточку

Задайте `height="fill"`.

<Example name="charts/Fill" />

Высоту задаёт контейнер, например соседняя карточка в той же строке сетки. Когда размер контейнера меняется, график перерисовывается.

## Доступность

График размечен как `<figure>` с именем из `label`, а все значения лежат в скрытой таблице данных для экранного диктора. Когда пользователь переходит по значениям стрелками, диктор объявляет категорию и значения серий.

Включите `showTable`, чтобы показать таблицу всем. Выключите `focusable`, если график не должен попадать в порядок табуляции.

<KeyboardReference name="NuiChart" />

## API

<ApiReference name="NuiChart" />

### Типы

```ts
interface ChartSpec {
  kind: 'column' | 'bar' | 'line' | 'area' | 'pie' | 'doughnut' | 'scatter';
  categories: ChartCategories;
  series: ChartSeries[];
  stacking?: 'none' | 'stacked' | 'percent';
  gaps?: 'break' | 'connect';
  valueAxis?: ChartValueAxis;
  secondaryAxis?: ChartValueAxis;
  categoryAxis?: { title?: string };
  hole?: number;
}

type ChartCategories =
  | { kind: 'text'; labels: string[] }
  | { kind: 'time'; values: number[] }
  | { kind: 'number'; values: number[] };

interface ChartSeries {
  id: string;
  name: string;
  values: (number | null)[];
  x?: number[];
  slot?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  mark?: 'column' | 'line' | 'area';
  axis?: 'primary' | 'secondary';
}

interface ChartValueAxis {
  title?: string;
  min?: number;
  max?: number;
  scale?: 'linear' | 'log';
  gridlines?: boolean;
}

interface ChartHit {
  index: number;
  series: number | undefined;
}
```
