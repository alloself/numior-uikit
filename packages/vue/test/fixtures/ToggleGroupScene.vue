<template>
  <div :dir="dir">
    <NuiToggleGroup v-if="slotted" v-bind="{ ...props, ...selection.props() }">
      <NuiButton
        v-for="item in items"
        :key="item.label"
        :value="item.value"
        :icon="item.icon"
        :disabled="item.disabled"
        :loading="item.label === loading"
      >
        {{ item.label }}
      </NuiButton>
    </NuiToggleGroup>
    <NuiToggleGroup v-else v-bind="{ ...props, ...selection.props() }" :items="items" />
    <button type="button" class="outside">Outside</button>
  </div>
</template>

<script setup lang="ts">
import { NuiButton, NuiToggleGroup, type NuiToggleGroupProps, type NuiToggleItem } from '../../src';
import type { Selection } from '../support/selection';

const {
  props = {},
  items,
  selection,
  dir = undefined,
  slotted = false,
  loading = undefined,
} = defineProps<{
  props?: Omit<NuiToggleGroupProps<unknown>, 'items'> | undefined;
  items: readonly NuiToggleItem<unknown>[];
  selection: Selection;
  dir?: 'ltr' | 'rtl' | undefined;
  slotted?: boolean | undefined;
  loading?: string | undefined;
}>();
</script>
