<template>
  <NuiCombobox
    v-model:values="picked"
    :options="options"
    label="Категории в выгрузке"
    placeholder="Найдите категорию"
    multiple
    selection-view="count"
    clearable
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiCombobox } from '@numior/kit';
import { categories } from '#demo/products';

const picked = ref(['seating', 'tables', 'lamps']);

const options = categories.flatMap((category) =>
  (category.children ?? []).map((child) => ({ value: child.value, label: child.label })),
);
</script>
