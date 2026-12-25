<template>
  <NuiButton
    variant="ghost"
    tone="neutral"
    size="sm"
    class="nui-code__copy"
    :class="{ 'nui-code__copy--floating': floating }"
    :icon="copied ? 'check' : 'copy'"
    swap-icon
    :aria-label="label"
    @click="emit('copy')"
  />
</template>

<script setup lang="ts">
import NuiButton from '../button/NuiButton.vue';
import type { NuiCodeCopyProps } from './code.types';

const { label, copied, floating = false } = defineProps<NuiCodeCopyProps>();

const emit = defineEmits<{ copy: [] }>();
</script>
