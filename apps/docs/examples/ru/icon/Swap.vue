<template>
  <NuiButton
    :icon="copied ? 'check' : 'copy'"
    swap-icon
    variant="outline"
    tone="neutral"
    :aria-label="copied ? 'Номер скопирован' : 'Скопировать номер заказа'"
    @click="copy('NUI-2048')"
  />
</template>

<script setup lang="ts">
import { NuiButton, useClipboard } from '@numior/kit';

const { copied, copy } = useClipboard();
</script>
