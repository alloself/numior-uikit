<template>
  <component
    :is="tag"
    :ref="member?.ref.value"
    :class="classes"
    v-bind="{ ...controlAttrs, ...member?.attrs.value }"
    @click="onClick"
  >
    <span class="nui-button__content">
      <NuiIcon v-if="icon" :icon="icon" :swap="swapIcon" />
      <slot />
      <NuiIcon v-if="iconEnd" :icon="iconEnd" class="nui-button__icon-end" />
    </span>
    <Transition v-if="loading !== undefined" name="nui-button__loader-" type="transition">
      <span v-if="loading" class="nui-button__loader">
        <NuiIcon icon="loader" class="nui-button__spinner" />
      </span>
    </Transition>
  </component>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue';
import NuiIcon from '../icon/NuiIcon.vue';
import { useButtonGroup } from '../shared/control-group/button-group-context';
import { destinationAttrs, useLinkTag } from '../shared/destination';
import { NuiTone } from '../shared/scale.types';
import {
  NuiButtonSize,
  NuiButtonType,
  NuiButtonVariant,
  type NuiButtonProps,
} from './button.types';
import { SlotContent, slotContent } from './icon-only';

const {
  variant = NuiButtonVariant.Solid,
  tone = NuiTone.Primary,
  size = NuiButtonSize.Md,
  type = NuiButtonType.Button,
  disabled = false,
  loading = undefined,
  iconOnly = undefined,
  round = false,
  grip = false,
  icon,
  iconEnd,
  swapIcon,
  as,
  href,
  to,
  value,
} = defineProps<NuiButtonProps>();

defineSlots<{ default?(): unknown }>();

const slots = useSlots();
const member = useButtonGroup()?.join({ value: () => value, disabled: () => disabled }) ?? null;

const squared = (): boolean => {
  const content = slotContent(slots.default);

  return (
    iconOnly ??
    (iconEnd === undefined &&
      (content === SlotContent.Icons || (content === SlotContent.Empty && icon !== undefined)))
  );
};

const leadsRound = (): boolean => {
  const followed = iconEnd !== undefined || slotContent(slots.default) !== SlotContent.Empty;

  return round && icon !== undefined && followed && member === null && !squared();
};

const ownClasses = computed(() => [
  'nui-button',
  `nui-button--variant-${variant}`,
  `nui-button--tone-${tone}`,
  `nui-button--size-${size}`,
  {
    'nui-button--loading': loading,
    'nui-button--disabled': disabled,
    'nui-button--icon-only': squared(),
    'nui-button--round': round,
    'nui-button--round-icon': leadsRound(),
    'nui-button--grip': grip,
  },
]);

const classes = computed(() => {
  if (member === null) {
    return ownClasses.value;
  }
  if (member.dressed) {
    return [...member.classes.value, { 'nui-button--loading': loading }];
  }

  return [...ownClasses.value, ...member.classes.value];
});

const nativeValue = computed(() =>
  typeof value === 'string' || typeof value === 'number' ? value : undefined,
);

const isLink = computed(() => href !== undefined || to !== undefined);
const linkTag = useLinkTag(() => ({ as, to }));
const tag = computed(() => (isLink.value ? linkTag.value : 'button'));

const controlAttrs = computed(() => {
  const busy = loading || undefined;

  if (isLink.value) {
    return {
      ...(disabled ? {} : destinationAttrs(href, to, linkTag.value)),
      'aria-disabled': disabled || loading ? 'true' : undefined,
      tabindex: disabled ? -1 : undefined,
      'aria-busy': busy,
    };
  }
  return {
    type,
    disabled,
    value: nativeValue.value,
    'aria-disabled': loading ? 'true' : undefined,
    'aria-busy': busy,
  };
});

const onClick = (event: MouseEvent): void => {
  const blocked = loading || (disabled && isLink.value);

  if (!blocked) {
    member?.press();

    return;
  }

  event.preventDefault();
  event.stopImmediatePropagation();
};
</script>
