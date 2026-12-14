<template>
  <div
    ref="root"
    class="nui-toggle-group"
    :class="[
      `nui-toggle-group--variant-${variant}`,
      `nui-toggle-group--size-${size}`,
      `nui-toggle-group--orientation-${orientation}`,
      { 'nui-toggle-group--disabled': disabled, 'nui-toggle-group--icon-only': iconOnly },
    ]"
    :role="multiple ? 'group' : 'radiogroup'"
    :aria-label="label"
    :aria-orientation="
      orientation === NuiToggleGroupOrientation.Vertical && !multiple ? 'vertical' : undefined
    "
    v-bind="group.listeners"
  >
    <span
      ref="startEdge"
      class="nui-toggle-group__edge nui-toggle-group__edge--start"
      aria-hidden="true"
      @mousedown.prevent
    >
      <NuiButton
        variant="ghost"
        tone="neutral"
        size="sm"
        icon="chevron-left"
        class="nui-toggle-group__scroll"
        tabindex="-1"
        @click="group.page(-1)"
      />
    </span>
    <div ref="track" class="nui-toggle-group__track">
      <slot>
        <NuiTooltip
          v-for="item in items"
          :key="keyOf(item.value)"
          :disabled="!iconOnly"
          :placement="tooltipPlacement"
        >
          <template #trigger="{ attrs }">
            <NuiButton
              :value="item.value"
              :disabled="item.disabled"
              :aria-label="iconOnly ? item.label : undefined"
              v-bind="{ ...attrs, 'aria-describedby': undefined }"
            >
              <slot name="item" :item="item" :selected="isSelected(item.value)">
                <NuiIcon v-if="item.icon" :icon="item.icon" class="nui-toggle-group__icon" />
                <span v-if="!iconOnly" class="nui-toggle-group__label">{{ item.label }}</span>
              </slot>
            </NuiButton>
          </template>
          {{ item.label }}
        </NuiTooltip>
      </slot>
    </div>
    <span
      ref="endEdge"
      class="nui-toggle-group__edge nui-toggle-group__edge--end"
      aria-hidden="true"
      @mousedown.prevent
    >
      <NuiButton
        variant="ghost"
        tone="neutral"
        size="sm"
        icon="chevron-right"
        class="nui-toggle-group__scroll"
        tabindex="-1"
        @click="group.page(1)"
      />
    </span>
  </div>
</template>

<script setup lang="ts" generic="T">
import { useMounted } from '@vueuse/core';
import { computed, useTemplateRef } from 'vue';
import { FloatingPlacement } from '@numior/primitives';
import NuiButton from '../button/NuiButton.vue';
import NuiIcon from '../icon/NuiIcon.vue';
import NuiTooltip from '../tooltip/NuiTooltip.vue';
import { provideButtonGroup } from '../shared/control-group/button-group-context';
import { useControlGroup } from '../shared/control-group/use-control-group';
import { useOptionSelection } from '../shared/use-option-selection';
import {
  NuiToggleGroupOrientation,
  NuiToggleGroupVariant,
  type NuiToggleGroupProps,
  type NuiToggleItemSlot,
} from './toggle-group.types';
import { NuiSize } from '../shared/scale.types';

const {
  items = [],
  multiple = false,
  required = false,
  variant = NuiToggleGroupVariant.Outline,
  size = NuiSize.Md,
  orientation = NuiToggleGroupOrientation.Horizontal,
  disabled = false,
  iconOnly = false,
  label,
  getKey,
} = defineProps<NuiToggleGroupProps<T>>();

const model = defineModel<T | null>({ default: null });
const values = defineModel<T[]>('values', { default: () => [] });

defineSlots<{
  default?(): unknown;
  item?(props: NuiToggleItemSlot<T>): unknown;
}>();

const root = useTemplateRef<HTMLElement>('root');
const track = useTemplateRef<HTMLElement>('track');
const startEdge = useTemplateRef<HTMLElement>('startEdge');
const endEdge = useTemplateRef<HTMLElement>('endEdge');
const mounted = useMounted();

const { keyOf, selectedKeys, choose, clear } = useOptionSelection<T>({
  options: () => items,
  model,
  values,
  multiple: () => multiple,
  getKey: () => getKey,
});

const group = useControlGroup({
  root,
  track,
  orientation: () => orientation,
  selected: (key) => selectedKeys.value.has(key),
  chosen: () => selectedKeys.value.size > 0,
  edges: {
    block: 'nui-toggle-group',
    root,
    startEdge,
    endEdge,
    enabled: () => orientation !== NuiToggleGroupOrientation.Vertical,
  },
});

const isSelected = (value: T): boolean => selectedKeys.value.has(keyOf(value));

const isLastSelected = (value: T): boolean => isSelected(value) && selectedKeys.value.size === 1;

const tooltipPlacement = computed(() => {
  if (orientation !== NuiToggleGroupOrientation.Vertical) {
    return FloatingPlacement.Bottom;
  }
  return mounted.value && group.direction.isRtl()
    ? FloatingPlacement.Left
    : FloatingPlacement.Right;
});

const toggle = (value: T): void => {
  if (required && isLastSelected(value)) {
    return;
  }
  if (multiple || !isSelected(value)) {
    choose(value);
  } else {
    clear();
  }
};

provideButtonGroup<T>({
  join: (member) => {
    if (member.value() === undefined) {
      return null;
    }

    const key = computed(() => {
      const value = member.value();

      return value === undefined ? '' : keyOf(value);
    });

    const selected = computed(() => selectedKeys.value.has(key.value));
    const off = (): boolean => disabled || member.disabled();

    group.join({ key: () => key.value, disabled: off });

    return {
      ref: computed(() => group.items.ref(key.value)),
      dressed: true,
      classes: computed(() => [
        'nui-toggle-group__item',
        { 'nui-toggle-group__item--selected': selected.value },
      ]),
      attrs: computed(() => {
        const pressed = selected.value ? 'true' : 'false';

        return {
          ...(multiple ? { 'aria-pressed': pressed } : { role: 'radio', 'aria-checked': pressed }),
          tabindex: group.tabindexOf(key.value),
          disabled: off(),
        };
      }),
      press: () => {
        const value = member.value();

        if (value === undefined) {
          return;
        }

        toggle(value);
      },
    };
  },
});
</script>
