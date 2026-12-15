<template>
  <NuiChip icon="calendar">Сегодня</NuiChip>
  <NuiChip icon-end="chevron-down">Статус: в работе</NuiChip>
  <NuiChip tone="success">
    <template #leading>
      <span class="size-2 flex-none rounded-full bg-success" aria-hidden="true" />
    </template>
    В сети
  </NuiChip>
  <NuiChip variant="outline" removable remove-label="Убрать фильтр «Входящие»">
    Входящие
    <template #trailing>
      <span class="tabular-nums">12</span>
    </template>
  </NuiChip>
</template>

<script setup lang="ts">
import { NuiChip } from '@numior/kit';
</script>
