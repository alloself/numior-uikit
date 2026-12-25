<template>
  <div
    v-for="row in rows"
    :key="row.name"
    class="flex gap-2"
    :data-testid="`${prefix}-${row.name}${suffix}`"
  >
    <div v-for="group in STEP_GROUPS" :key="group.label" class="flex" :class="group.width">
      <span
        v-for="step in group.steps"
        :key="step"
        class="flex-1 h-8"
        :class="row.fills[step - 1]"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { STEP_GROUPS, type ScaleRowsProps } from './scale-swatches';

const { rows, prefix, suffix = '' } = defineProps<ScaleRowsProps>();
</script>
