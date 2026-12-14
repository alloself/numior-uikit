<template>
  <div>
    <NuiToggleGroup model-value="post" label="Delivery">
      <NuiButton value="courier">Courier</NuiButton>
      <NuiButton value="pickup" disabled>Pickup</NuiButton>
      <NuiButton value="post">Post</NuiButton>
    </NuiToggleGroup>
    <NuiButtonGroup label="Clipboard">
      <NuiButton variant="outline" disabled>Cut</NuiButton>
      <NuiButton variant="outline">Copy</NuiButton>
      <NuiButton variant="outline">Paste</NuiButton>
    </NuiButtonGroup>
  </div>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup, NuiToggleGroup } from '../../../src';
</script>
