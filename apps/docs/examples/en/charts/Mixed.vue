<template>
  <NuiChart
    :spec="spec"
    label="Revenue and average order by month"
    :height="HEIGHT"
    class="w-full"
  />
</template>

<script setup lang="ts">
import { groupBy, meanBy, sortBy, sumBy, upperFirst } from 'lodash-es';
import { NuiChart, type ChartSpec } from '@numior/kit/charts';
import { monthKeyOf } from '@numior/kit';
import { ordersOf } from '#demo/many-orders';

const HEIGHT = 280;

const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
const byMonth = groupBy(ordersOf(600), (order) => monthKeyOf(order.date));
const months = sortBy(Object.keys(byMonth));

const spec: ChartSpec = {
  kind: 'column',
  categories: {
    kind: 'text',
    labels: months.map((month) => upperFirst(monthName.format(Date.parse(month)))),
  },
  series: [
    {
      id: 'revenue',
      name: 'Revenue',
      values: months.map((month) => sumBy(byMonth[month], (order) => order.total)),
    },
    {
      id: 'average',
      name: 'Average order',
      mark: 'line',
      axis: 'secondary',
      values: months.map((month) => Math.round(meanBy(byMonth[month], (order) => order.total))),
    },
  ],
  valueAxis: { title: 'Revenue, $' },
  secondaryAxis: { title: 'Average order, $' },
};
</script>
