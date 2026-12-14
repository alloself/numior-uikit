<template>
  <NuiTooltip placement="bottom">
    <template #trigger="{ attrs }">
      <NuiButton
        v-bind="attrs"
        variant="ghost"
        tone="neutral"
        icon="copy"
        aria-label="Скопировать ссылку"
      />
    </template>
    Скопировать ссылку
    <NuiKbd keys="mod+shift+c" size="sm" variant="soft" />
  </NuiTooltip>
</template>

<script setup lang="ts">
import { NuiButton, NuiKbd, NuiTooltip } from '@numior/kit';
</script>
