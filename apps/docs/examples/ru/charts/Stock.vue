<template>
  <NuiChart :spec="spec" label="Цена акции за две недели" :height="HEIGHT" class="w-full" />
</template>

<script setup lang="ts">
import { NuiChart, type ChartSpec } from '@numior/kit/charts';

const HEIGHT = 320;

const days = [
  { date: '2026-09-14', open: 312, high: 318, low: 309, close: 316, volume: 420 },
  { date: '2026-09-15', open: 316, high: 321, low: 314, close: 319, volume: 380 },
  { date: '2026-09-16', open: 319, high: 320, low: 311, close: 313, volume: 510 },
  { date: '2026-09-17', open: 313, high: 317, low: 306, close: 308, volume: 640 },
  { date: '2026-09-18', open: 308, high: 315, low: 307, close: 314, volume: 450 },
  { date: '2026-09-21', open: 315, high: 324, low: 313, close: 322, volume: 570 },
  { date: '2026-09-22', open: 322, high: 328, low: 320, close: 327, volume: 610 },
  { date: '2026-09-23', open: 327, high: 329, low: 321, close: 323, volume: 390 },
  { date: '2026-09-24', open: 323, high: 326, low: 318, close: 320, volume: 350 },
  { date: '2026-09-25', open: 320, high: 331, low: 319, close: 330, volume: 720 },
];

const spec: ChartSpec = {
  kind: 'stock',
  categories: { kind: 'time', values: days.map((day) => Date.parse(day.date)) },
  series: [
    { id: 'volume', name: 'Объём, тыс.', mark: 'column', values: days.map((day) => day.volume) },
    {
      id: 'open',
      name: 'Открытие',
      quote: 'open',
      axis: 'secondary',
      values: days.map((day) => day.open),
    },
    {
      id: 'high',
      name: 'Максимум',
      quote: 'high',
      axis: 'secondary',
      values: days.map((day) => day.high),
    },
    {
      id: 'low',
      name: 'Минимум',
      quote: 'low',
      axis: 'secondary',
      values: days.map((day) => day.low),
    },
    {
      id: 'close',
      name: 'Закрытие',
      quote: 'close',
      axis: 'secondary',
      values: days.map((day) => day.close),
    },
  ],
  valueAxis: { title: 'Объём, тыс.', max: 3000 },
  secondaryAxis: { title: 'Цена, ₽' },
};
</script>
