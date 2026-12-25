<template>
  <section class="panel" aria-labelledby="scale-title">
    <div class="section-heading">
      <h2 id="scale-title">Шкала цвета</h2>
      <span class="tag">ступени 1–12 · считает браузер</span>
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
        <div class="flex gap-2 text-xs text-muted-foreground">
          <div
            v-for="group in STEP_GROUPS"
            :key="group.label"
            class="flex min-w-0 flex-wrap content-end"
            :class="group.width"
          >
            <span class="w-full text-center">{{ group.label }}</span>
            <span v-for="step in group.steps" :key="step" class="flex-1 text-center">{{
              step
            }}</span>
          </div>
        </div>
        <ScaleRows :rows="SCALE_ROWS" :prefix="`scale-${scope.name}`" />
        <span class="text-sm text-muted-foreground">Альфа-ступени a1–a12</span>
        <ScaleRows :rows="ALPHA_ROWS" :prefix="`scale-${scope.name}`" suffix="-alpha" />
      </div>
    </div>
    <h3 class="mt-6 mb-3 text-base font-medium">Наведение и нажатие залитых кнопок</h3>
    <div class="grid-auto-lg gap-4">
      <div
        v-for="scope in STATE_SCOPES"
        :key="scope.name"
        class="flex flex-col gap-2 p-4 border rounded-lg bg-surface text-foreground"
        :class="scope.theme"
      >
        <span class="text-sm text-muted-foreground">{{ scope.label }}</span>
        <div class="flex flex-wrap gap-2">
          <NuiButton
            v-for="tone in STATE_TONES"
            :key="tone"
            :tone
            size="sm"
            :data-testid="`scale-${scope.name}-button-${tone}`"
            >{{ tone }}</NuiButton
          >
        </div>
      </div>
    </div>
    <h3 class="mt-6 mb-3 text-base font-medium">
      Каждый тон в каждом варианте, выключенные и загрузка
    </h3>
    <div class="flex flex-col gap-2">
      <div v-for="tone in STATE_TONES" :key="tone" class="flex flex-wrap gap-2">
        <NuiButton
          v-for="variant in STATE_VARIANTS"
          :key="variant"
          :variant
          :tone
          size="sm"
          :data-testid="`scale-variant-${tone}-${variant}`"
          >{{ tone }} {{ variant }}</NuiButton
        >
      </div>
      <div class="flex flex-wrap gap-2">
        <NuiButton tone="success" size="sm" disabled data-testid="scale-idle-disabled"
          >disabled</NuiButton
        >
        <NuiButton tone="success" size="sm" href="#scale" disabled data-testid="scale-idle-link"
          >disabled link</NuiButton
        >
        <NuiButton tone="success" size="sm" loading data-testid="scale-idle-loading"
          >loading</NuiButton
        >
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { NuiButton } from '@numior/vue';
import ScaleRows from './ScaleRows.vue';
import {
  ALPHA_ROWS,
  SCALE_ROWS,
  SCALE_SCOPES,
  STATE_SCOPES,
  STATE_TONES,
  STATE_VARIANTS,
  STEP_GROUPS,
} from './scale-swatches';
</script>
