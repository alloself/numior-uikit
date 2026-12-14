<template>
  <div
    ref="root"
    role="toolbar"
    class="nui-button-group"
    :class="`nui-button-group--orientation-${orientation}`"
    :aria-label="label"
    :aria-orientation="orientation"
    v-bind="group.listeners"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { noop } from 'lodash-es';
import { computed, useId, useTemplateRef } from 'vue';
import { provideButtonGroup } from '../shared/control-group/button-group-context';
import { useControlGroup } from '../shared/control-group/use-control-group';
import { NuiButtonGroupOrientation, type NuiButtonGroupProps } from './button-group.types';

const { orientation = NuiButtonGroupOrientation.Horizontal, label } =
  defineProps<NuiButtonGroupProps>();

defineSlots<{ default?(): unknown }>();

const root = useTemplateRef<HTMLElement>('root');

const group = useControlGroup({
  root,
  track: root,
  orientation: () => orientation,
  selected: () => false,
  chosen: () => false,
});

provideButtonGroup({
  join: (member) => {
    const key = useId();

    group.join({ key: () => key, disabled: member.disabled });

    return {
      ref: computed(() => group.items.ref(key)),
      dressed: false,
      classes: computed(() => ['nui-button-group__item']),
      attrs: computed(() => ({ tabindex: group.tabindexOf(key) })),
      press: noop,
    };
  },
});
</script>
