<template>
  <div class="flex gap-1">
    <NuiButton
      v-nui-tooltip="'Makes a draft with the same items'"
      variant="ghost"
      tone="neutral"
      icon="copy"
      aria-label="Copy the order"
    />
    <NuiButton
      v-nui-tooltip="'Copies a link for the customer'"
      variant="ghost"
      tone="neutral"
      icon="link"
      aria-label="Order link"
    />
    <NuiButton
      v-nui-tooltip:bottom="'The order stays in the bin for 30 days'"
      variant="ghost"
      tone="error"
      icon="trash"
      aria-label="Delete the order"
    />
  </div>
</template>

<script setup lang="ts">
import { NuiButton, vNuiTooltip } from '@numior/kit';
</script>
