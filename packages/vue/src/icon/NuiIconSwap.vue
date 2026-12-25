<template>
  <Transition name="nui-icon__glyph-" type="transition" :css="moving">
    <component :is="shown" v-if="shown" class="nui-icon__glyph" focusable="false" />
  </Transition>
</template>

<script setup lang="ts">
import { iconPending, loadedIcon, loadIcon } from '@numior/primitives';
import { shallowRef, watch, type Component } from 'vue';
import type { NuiIconSwapProps } from './icon.types';

const { glyph } = defineProps<NuiIconSwapProps>();

const shown = shallowRef<Component | undefined>(glyph);
const moving = shallowRef(false);

let drawn = glyph;

const draw = (next: Component | undefined, loaded: Component | undefined): void => {
  moving.value = !iconPending(drawn);
  drawn = next;
  shown.value = loaded;
};

const drawLoaded = async (next: Component): Promise<void> => {
  const loaded = await loadIcon(next).catch(() => undefined);

  if (loaded === undefined || next !== glyph || next === drawn) {
    return;
  }

  draw(next, loaded);
};

watch(
  () => glyph,
  (next) => {
    if (next === drawn) {
      return;
    }

    if (next !== undefined && iconPending(next)) {
      void drawLoaded(next);

      return;
    }

    draw(next, loadedIcon(next));
  },
);
</script>
