<template>
  <div>
    <NuiButtonGroup v-bind="props">
      <NuiButton
        v-for="action in actions"
        :key="action"
        variant="outline"
        tone="neutral"
        :disabled="disabled.includes(action)"
        @click="emit('act', action)"
      >
        {{ action }}
      </NuiButton>
    </NuiButtonGroup>
    <button type="button" class="outside">Outside</button>
  </div>
</template>

<script setup lang="ts">
import { NuiButton, NuiButtonGroup, type NuiButtonGroupProps } from '../../src';

const {
  props = {},
  actions,
  disabled = [],
} = defineProps<{
  props?: NuiButtonGroupProps | undefined;
  actions: readonly string[];
  disabled?: readonly string[] | undefined;
}>();

const emit = defineEmits<{ act: [action: string] }>();
</script>
