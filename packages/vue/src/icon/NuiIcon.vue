<template>
  <span
    ref="root"
    class="nui-icon"
    :class="{ 'nui-icon--filled': filled, 'nui-icon--swap': swap }"
    :style="transformStyle"
    aria-hidden="true"
    @animationend="settle"
    @animationcancel="settle"
  >
    <NuiIconSwap v-if="swap" :glyph="glyph" />
    <component :is="glyph" v-else-if="glyph" class="nui-icon__glyph" focusable="false" />
  </span>
</template>

<script setup lang="ts">
import { iconPending } from '@numior/primitives';
import { computed, onMounted, useTemplateRef } from 'vue';
import NuiIconSwap from './NuiIconSwap.vue';
import { useIcon } from './use-icon';
import type { NuiIconProps } from './icon.types';

const APPEARING = 'nui-icon--appearing';

const { icon, transform, filled, swap } = defineProps<NuiIconProps>();

const transformStyle = computed(() =>
  transform === undefined
    ? undefined
    : {
        '--_rotate': transform.rotate === undefined ? undefined : `${String(transform.rotate)}deg`,
        '--_scale': transform.scale === undefined ? undefined : String(transform.scale),
      },
);

const root = useTemplateRef<HTMLElement>('root');
const glyph = useIcon(() => icon);

onMounted(() => {
  const element = root.value;

  if (element === null || element.childElementCount > 0 || !iconPending(glyph.value)) {
    return;
  }

  element.classList.add(APPEARING);
});

const settle = (event: AnimationEvent): void => {
  if (event.target === event.currentTarget) {
    return;
  }

  root.value?.classList.remove(APPEARING);
};
</script>
