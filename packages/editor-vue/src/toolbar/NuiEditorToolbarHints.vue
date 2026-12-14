<template>
  <NuiTooltip
    :anchor="{ within: anchor, selector: '.nui-editor-toolbar__action' }"
    :disabled="disabled"
    placement="bottom"
  >
    <template #default="{ target }">
      {{ hints.faceOf(target)?.label }}
      <NuiKbd
        v-if="hints.faceOf(target)?.shortcut !== undefined"
        :keys="hints.faceOf(target)?.shortcut"
        size="sm"
        variant="soft"
      />
    </template>
  </NuiTooltip>
</template>

<script setup lang="ts">
import { NuiKbd, NuiTooltip } from '@numior/vue';
import type { NuiEditorToolbarHintsProps } from './toolbar.types';

const { anchor, hints, disabled = false } = defineProps<NuiEditorToolbarHintsProps>();
</script>
