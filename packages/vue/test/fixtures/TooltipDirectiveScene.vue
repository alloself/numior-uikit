<template>
  <div class="scene">
    <input class="outside" />
    <p id="note">Removes the draft for good</p>
    <span class="row">
      <button v-if="shown" v-nui-tooltip:[placement]="text" class="act" aria-describedby="note">
        Delete
      </button>
      <span class="next">Undo</span>
    </span>
    <span class="list">
      <button v-for="item in items" :key="item" v-nui-tooltip="item" class="item">
        {{ item }}
      </button>
    </span>
  </div>
</template>

<script setup lang="ts">
import type { FloatingPlacement } from '@numior/primitives';
import { vNuiTooltip } from '../../src';

const {
  text,
  placement,
  shown = true,
  items = [],
} = defineProps<{
  text?: string | undefined;
  placement?: FloatingPlacement | undefined;
  shown?: boolean | undefined;
  items?: readonly string[] | undefined;
}>();
</script>
