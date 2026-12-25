<template>
  <NuiChart :spec="sales" label="Цена, продажи и выручка товаров" :height="HEIGHT" class="w-full" />
</template>

<script setup lang="ts">
import { groupBy, sumBy } from 'lodash-es';
import { NuiChart, type ChartSpec } from '@numior/kit/charts';
import { ordersOf } from '#demo/many-orders';
import { products } from '#demo/products';

const HEIGHT = 320;

const bySku = groupBy(
  ordersOf(600).flatMap((order) => order.lines),
  (line) => line.sku,
);

const sold = products.map((product) => sumBy(bySku[product.sku], (line) => line.quantity));

const sales: ChartSpec = {
  kind: 'bubble',
  categories: { kind: 'number', values: products.map((product) => product.price) },
  categoryAxis: { title: 'Цена, ₽' },
  valueAxis: { title: 'Продано, шт.' },
  bubbles: { title: 'Выручка, ₽' },
  series: [
    {
      id: 'products',
      name: 'Товары',
      values: sold,
      sizes: products.map((product, index) => (sold[index] ?? 0) * product.price),
    },
  ],
};
</script>
