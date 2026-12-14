<template>
  <NuiTable
    :columns="columns"
    :rows="readings"
    :get-key="keyOf"
    :pinned-rows="pinned"
    height="20rem"
    size="sm"
    caption="10 000 показаний"
  />
</template>

<script setup lang="ts">
import { NuiTable, type NuiTableColumn } from '@numior/kit/table';

interface Reading {
  readonly id: number | null;
  readonly sensor: string;
  readonly zone: string;
  readonly value: number;
  readonly humidity: number;
  readonly at: number | null;
}

const ZONES = ['Склад', 'Цех', 'Офис', 'Серверная'];
const START = Date.UTC(2026, 8, 1);
const MINUTE = 60_000;

const readings: Reading[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: index + 1,
  sensor: `Датчик ${(index % 24) + 1}`,
  zone: ZONES[index % ZONES.length] ?? '',
  value: 18 + ((index * 7) % 15),
  humidity: 40 + ((index * 13) % 35),
  at: START + index * MINUTE,
}));

const pinned: Reading[] = [
  { id: null, sensor: 'Норма', zone: 'Все зоны', value: 22, humidity: 45, at: null },
];

const when = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

const columns: NuiTableColumn<Reading>[] = [
  {
    key: 'id',
    label: '№',
    type: 'number',
    width: 88,
    pin: 'start',
    value: 'id',
    format: (value) => String(value),
  },
  { key: 'sensor', label: 'Датчик', type: 'text', width: 160, value: 'sensor' },
  { key: 'zone', label: 'Зона', type: 'text', width: 140, filter: 'set', value: 'zone' },
  {
    key: 'value',
    label: 'Температура',
    type: 'number',
    width: 150,
    value: 'value',
    format: (value) => `${value} °C`,
  },
  {
    key: 'humidity',
    label: 'Влажность',
    type: 'number',
    width: 150,
    value: 'humidity',
    format: (value) => `${value} %`,
  },
  {
    key: 'at',
    label: 'Время',
    type: 'date',
    width: 180,
    value: 'at',
    format: (value) => when.format(value),
  },
];

const keyOf = (reading: Reading): number | string => reading.id ?? 'norm';
</script>
