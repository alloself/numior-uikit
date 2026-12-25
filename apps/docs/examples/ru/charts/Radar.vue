<template>
  <NuiChart
    :spec="spec"
    label="Заказы по дням недели: курьер и самовывоз"
    :height="HEIGHT"
    class="w-full"
  />
</template>

<script setup lang="ts">
import { countBy, upperFirst } from 'lodash-es';
import { NuiChart, type ChartSpec } from '@numior/kit/charts';
import { ordersOf } from '#demo/many-orders';

const HEIGHT = 320;

const MONDAY = Date.UTC(2026, 8, 21);
const DAY = 86_400_000;

const dayName = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', timeZone: 'UTC' });
const days = Array.from({ length: 7 }, (_, index) => dayName.format(MONDAY + index * DAY));

const counts = countBy(
  ordersOf(600),
  (order) => `${order.delivery} ${dayName.format(Date.parse(order.date))}`,
);

const spec: ChartSpec = {
  kind: 'radar',
  categories: { kind: 'text', labels: days.map(upperFirst) },
  series: [
    {
      id: 'courier',
      name: 'Курьер',
      values: days.map((day) => counts[`courier ${day}`] ?? 0),
    },
    {
      id: 'pickup',
      name: 'Самовывоз',
      mark: 'area',
      values: days.map((day) => counts[`pickup ${day}`] ?? 0),
    },
  ],
};
</script>
