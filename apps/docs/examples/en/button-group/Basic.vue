<template>
  <NuiButtonGroup label="Clipboard">
    <NuiButton variant="outline" tone="neutral" icon="copy">Copy</NuiButton>
    <NuiButton variant="outline" tone="neutral" icon="clipboard-paste">Paste</NuiButton>
    <NuiButton variant="outline" tone="neutral" icon="ellipsis" aria-label="More actions" />
  </NuiButtonGroup>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup } from '@numior/kit';
</script>
