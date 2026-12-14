<template>
  <NuiButtonGroup label="Буфер обмена">
    <NuiButton variant="outline" tone="neutral" icon="copy">Копировать</NuiButton>
    <NuiButton variant="outline" tone="neutral" icon="clipboard-paste">Вставить</NuiButton>
    <NuiButton variant="outline" tone="neutral" icon="ellipsis" aria-label="Ещё действия" />
  </NuiButtonGroup>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup } from '@numior/kit';
</script>
