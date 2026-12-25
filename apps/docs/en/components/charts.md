# Charts

Every chart is built from one object that holds the categories and the series of values.

<Example name="charts/Revenue" />

Hover a column or walk the columns with the arrow keys to see the value in a tooltip.

## Installation

```ts
import { NuiChart } from '@numior/kit/charts';
```

Series colors come from the theme tokens `--color-chart-1`…`--color-chart-8`, so they follow the light and dark theme.

## Chart definition

Describe the chart as a `ChartSpec` object and pass it to `spec`:

```ts
import type { ChartSpec } from '@numior/kit/charts';

const revenue: ChartSpec = {
  kind: 'column',
  categories: { kind: 'text', labels: ['April', 'May', 'June'] },
  series: [{ id: 'revenue', name: 'Revenue, $', values: [3_508_600, null, 3_287_600] }],
};
```

A series holds one value per category, in the same order. Put `null` where a value is missing: the chart draws nothing there, and the tooltip shows a dash.

## Examples

### Comparing series

Pass several series to show them side by side.

<Example name="charts/Compare" />

### Stacked series

Set `stacking` to put the series on top of each other.

<Example name="charts/Stacked" />

With `percent`, every column adds up to 100% and shows the share of each status. Lines and areas stack the same way.

### Columns and a line

Draw a series as a line or an area with `mark`, and give it a second scale with `axis: 'secondary'`.

<Example name="charts/Mixed" />

The second scale stands on the other side of the chart. Its title, bounds and grid come from `secondaryAxis`. The series of `column`, `line` and `area` charts accept a mark and a scale of their own.

The series drawn as the chart's `kind` are stacked, separately on each scale. With `stacking: 'percent'`, give a line on the same scale as shares from 0 to 1. Next to columns, dates are spaced evenly.

### Horizontal bars

Set `kind: 'bar'` when the category names are long.

<Example name="charts/Bars" />

### Trend

Pass the dates in `{ kind: 'time' }` categories.

<Example name="charts/Trend" />

The dates are timestamps in milliseconds. The axis labels them in UTC, and the step between the dates sets the form of the label, from seconds to years. Set `kind: 'area'` to fill the space under the line.

### Line across empty days

Set `gaps: 'connect'` to carry the line over missing values.

<Example name="charts/Gaps" />

A day without orders has no amount per order, so the series holds `null` there. By default the line breaks at every `null`. With `connect`, a dashed segment joins the points on both sides of the gap.

### Shares

Set `kind: 'doughnut'` to show each category as a part of the whole.

<Example name="charts/Shares" />

The tooltip shows the value together with its share. Each category gets its own color, so the legend lists the categories. A pie draws only the first series, and a doughnut draws every series as a ring of its own.

### Relation of two values

Set `kind: 'scatter'` and pass numbers in `{ kind: 'number' }` categories.

<Example name="charts/Scatter" />

The categories place each point along the horizontal axis, and the series values place it along the vertical one. When every series has places of its own, pass them in its `x` and leave the categories empty: `{ kind: 'number', values: [] }`.

Name the axes in `categoryAxis.title` and `valueAxis.title`: the same titles name the rows of the tooltip.

### A third value

Set `kind: 'bubble'` and pass the sizes of the circles in `sizes`.

<Example name="charts/Bubbles" />

The size sets the area of the circle, or its width with `bubbles.by: 'width'`. The tooltip and the table take the name of this value from `bubbles.title`. A point without a size, or with a zero or negative one, is not drawn.

The largest circle is a quarter of the shorter side of the chart wide. The number in `bubbles.scale` multiplies the size of every circle: with `0.5` they are half as wide.

### Prices of a day

Set `kind: 'stock'` and mark the price series in `quote`.

<Example name="charts/Stock" />

The line runs from the lowest price of the day to the highest one, and the box runs from open to close. The box is filled when the price fell over the day. Without an `open` series, a notch at the closing price replaces the box.

A series without `quote` is drawn as a line or by its `mark`. The days stand at even steps, so weekends leave no empty places.

### Comparison by several traits

Set `kind: 'radar'` to give every category a spoke of its own.

<Example name="charts/Radar" />

The spokes go clockwise from the top one, and the scale starts at zero in the center. A series with `mark: 'area'` is filled. This chart has no second scale, no stacking and no axis titles.

### Value selection

Bind `v-model:selected` to show the orders of the month the user picks.

<Example name="charts/Selection" />

While a column is selected, the other columns fade. A second click or Enter on the selected column clears the model to `null`.

### Custom tooltip

Put your own content in the `tooltip` slot.

<Example name="charts/Tooltip" />

Find your own data by the category index in `hit`, and take the title from `content`. Screen readers still announce the built-in text with the category and the values of every series.

### Chart filling a card

Set `height="fill"` to stretch the chart to the height of its container.

<Example name="charts/Fill" />

The container needs a height of its own: in a grid row, the card stretches to the height of its neighbor. The chart redraws whenever the container changes size.

## Accessibility

The chart is a figure named by `label`, and a hidden data table repeats every value for screen readers. When the arrow keys reach a value, a screen reader announces it with the text of the built-in tooltip.

Set `showTable` to show the data table to everyone. Set `:focusable="false"` to take the chart out of the Tab order.

<KeyboardReference name="NuiChart" />

## API

<ApiReference name="NuiChart" />

### Types

```ts
interface ChartSpec {
  kind:
    | 'column'
    | 'bar'
    | 'line'
    | 'area'
    | 'pie'
    | 'doughnut'
    | 'scatter'
    | 'radar'
    | 'bubble'
    | 'stock';
  categories: ChartCategories;
  series: ChartSeries[];
  stacking?: 'none' | 'stacked' | 'percent';
  gaps?: 'break' | 'connect';
  valueAxis?: ChartValueAxis;
  secondaryAxis?: ChartValueAxis;
  categoryAxis?: { title?: string };
  hole?: number;
  bubbles?: { title?: string; scale?: number; by?: 'area' | 'width' };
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
  sizes?: (number | null)[];
  slot?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  mark?: 'column' | 'line' | 'area';
  axis?: 'primary' | 'secondary';
  quote?: 'open' | 'high' | 'low' | 'close';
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
