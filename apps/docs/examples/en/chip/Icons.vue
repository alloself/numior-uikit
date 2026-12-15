<template>
  <NuiChip icon="calendar">Today</NuiChip>
  <NuiChip icon-end="chevron-down">Status: in progress</NuiChip>
  <NuiChip tone="success">
    <template #leading>
      <span class="size-2 flex-none rounded-full bg-success" aria-hidden="true" />
    </template>
    Online
  </NuiChip>
  <NuiChip variant="outline" removable remove-label="Remove the Inbox filter">
    Inbox
    <template #trailing>
      <span class="tabular-nums">12</span>
    </template>
  </NuiChip>
</template>

<script setup lang="ts">
import { NuiChip } from '@numior/kit';
</script>
