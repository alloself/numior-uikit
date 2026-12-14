<template>
  <div
    class="nui-banner"
    :class="[
      `nui-banner--variant-${variant}`,
      `nui-banner--placement-${placement}`,
      `nui-banner--tone-${tone}`,
      { 'nui-banner--closed': !open },
    ]"
    :role="tone === NuiTone.Error ? 'alert' : 'status'"
  >
    <NuiIcon v-if="iconAlias" :icon="iconAlias" class="nui-banner__icon" />
    <div class="nui-banner__body">
      <p v-if="hasTitle()" class="nui-banner__title">
        <slot name="title">{{ title }}</slot>
      </p>
      <div v-if="hasBody()" class="nui-banner__description">
        <slot>{{ description }}</slot>
      </div>
      <div v-if="$slots.actions" class="nui-banner__actions">
        <slot name="actions" />
      </div>
    </div>
    <NuiButton
      v-if="closable"
      variant="ghost"
      tone="neutral"
      size="sm"
      class="nui-banner__close"
      :aria-label="closeText"
      icon="x"
      @click="close"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue';
import { useMessages } from '@numior/primitives';
import NuiButton from '../button/NuiButton.vue';
import NuiIcon from '../icon/NuiIcon.vue';
import { toneIcon } from '../shared/tone-icon';
import { bannerMessages } from './banner.messages';
import { NuiBannerPlacement, NuiBannerVariant, type NuiBannerProps } from './banner.types';
import { NuiTone } from '../shared/scale.types';

const {
  variant = NuiBannerVariant.Soft,
  placement = NuiBannerPlacement.Inline,
  tone = NuiTone.Info,
  title,
  description,
  icon,
  hideIcon = false,
  closable = false,
  closeLabel,
} = defineProps<NuiBannerProps>();

const open = defineModel<boolean>('open', { default: true });
const emit = defineEmits<{ close: [] }>();

const slots = useSlots();
const messages = useMessages(bannerMessages);

const closeText = computed(() => closeLabel ?? messages.value.close);
const iconAlias = computed(() => (hideIcon ? undefined : (icon ?? toneIcon(tone))));
const hasTitle = (): boolean => Boolean(title || slots.title);
const hasBody = (): boolean => Boolean(description || slots.default);

const close = (): void => {
  open.value = false;
  emit('close');
};
</script>
