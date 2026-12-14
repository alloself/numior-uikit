<template>
  <div class="toolbar">
    <NuiButton v-nui-tooltip:bottom="'Deletes the draft'" icon="trash" aria-label="Delete" />
    <span class="next">Undo</span>
  </div>
</template>

<script setup lang="ts">
import { NuiButton, vNuiTooltip } from '../../../src';
</script>
