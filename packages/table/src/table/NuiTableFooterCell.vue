<template>
  <span v-if="countText" class="nui-table__total">
    <span class="nui-table__text">{{ text }}</span>
    <span class="nui-table__count">{{ countText }}</span>
  </span>
  <span v-else class="nui-table__text">{{ text }}</span>
</template>

<script setup lang="ts">
import type { NuiTableFooterCellProps } from './table.types';

const { text, countText } = defineProps<NuiTableFooterCellProps>();
</script>
