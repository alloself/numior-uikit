<template>
  <NuiButtonGroup orientation="vertical" label="Zoom">
    <NuiButton variant="outline" tone="neutral" icon="plus" aria-label="Zoom in" />
    <NuiButton variant="outline" tone="neutral" icon="minus" aria-label="Zoom out" />
  </NuiButtonGroup>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup } from '@numior/kit';
</script>
