<template>
  <div
    v-for="row in rows"
    :key="row.name"
    class="flex"
    :data-testid="`${prefix}-${row.name}${suffix}`"
  >
    <span v-for="fill in row.fills" :key="fill" class="flex-1 h-8" :class="fill" />
  </div>
</template>

<script setup lang="ts">
import type { ScaleRowsProps } from './scale-swatches';

const { rows, prefix, suffix = '' } = defineProps<ScaleRowsProps>();
</script>
