<template>
  <NuiButtonGroup orientation="vertical" label="Масштаб">
    <NuiButton variant="outline" tone="neutral" icon="plus" aria-label="Приблизить" />
    <NuiButton variant="outline" tone="neutral" icon="minus" aria-label="Отдалить" />
  </NuiButtonGroup>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup } from '@numior/kit';
</script>
