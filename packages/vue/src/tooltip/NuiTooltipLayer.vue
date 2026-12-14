<template>
  <Teleport v-for="view in views" :key="view.id" :to="view.host">
    <NuiTooltip
      :id="view.id"
      :anchor="view.anchor"
      :placement="view.placement"
      :disabled="view.text === ''"
    >
      {{ view.text }}
    </NuiTooltip>
  </Teleport>
</template>

<script setup lang="ts">
import NuiTooltip from './NuiTooltip.vue';
import type { NuiTooltipLayerProps } from './tooltip.types';

const { views } = defineProps<NuiTooltipLayerProps>();
</script>
