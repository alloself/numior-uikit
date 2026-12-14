<template>
  <NuiList
    v-model="frequency"
    :items="options"
    selectable="single"
    variant="outline"
    label="Частота уведомлений"
    class="w-full max-w-sm"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiList, type NuiOption } from '@numior/kit';

const options: NuiOption<string>[] = [
  { value: 'instant', label: 'Сразу', description: 'Каждое событие отдельным письмом' },
  { value: 'daily', label: 'Раз в день', description: 'Одна сводка утром' },
  {
    value: 'weekly',
    label: 'Раз в неделю',
    description: 'Доступно на платном тарифе',
    disabled: true,
  },
];

const frequency = ref<string | null>('daily');
</script>
