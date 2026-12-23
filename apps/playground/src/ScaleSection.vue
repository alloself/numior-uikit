<template>
  <section class="panel" aria-labelledby="scale-title">
    <div class="section-heading">
      <h2 id="scale-title">Шкала цвета</h2>
      <span class="tag">ступени 1–9, 11, 12 · считает браузер</span>
    </div>
    <div class="grid-auto-lg gap-4">
      <div
        v-for="scope in SCALE_SCOPES"
        :key="scope.name"
        class="flex flex-col gap-2 p-4 border rounded-lg bg-surface text-foreground"
        :class="scope.theme"
        :data-testid="`scale-${scope.name}`"
      >
        <span class="text-sm text-muted-foreground">{{ scope.label }}</span>
        <div class="flex text-xs text-muted-foreground">
          <span v-for="step in SCALE_STEPS" :key="step" class="flex-1 text-center">{{ step }}</span>
        </div>
        <div
          v-for="row in SCALE_ROWS"
          :key="row.name"
          class="flex"
          :data-testid="`scale-${scope.name}-${row.name}`"
        >
          <span v-for="fill in row.fills" :key="fill" class="flex-1 h-8" :class="fill" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { SCALE_ROWS, SCALE_SCOPES, SCALE_STEPS } from './scale-swatches';
</script>
