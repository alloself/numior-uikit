<template>
  <span v-if="derivation !== undefined" class="inline-flex flex-wrap items-center gap-x-1">
    <template v-if="mix !== undefined">
      {{ mix.share }}{{ texts.tokenPercentOf }} <code>{{ mix.source }}</code> {{ overText }}
      <code v-if="overToken !== undefined">{{ overToken }}</code>
    </template>
    <template v-else>
      {{ lead }} <code>{{ derivation.source }}</code>
    </template>
    <NuiTooltip v-if="formula">
      <template #trigger="{ attrs }">
        <NuiButton
          v-bind="attrs"
          size="xs"
          variant="ghost"
          tone="neutral"
          icon="info"
          :aria-label="texts.tokenFormula"
        />
      </template>
      <code class="wrap-anywhere">{{ row.light }}</code>
    </NuiTooltip>
  </span>
  <code v-else class="wrap-anywhere">{{ row.light }}</code>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { NuiButton, NuiTooltip } from '@numior/vue';
import { TokenDerivationKind, type TokenValueProps } from '../theme.types';

const SURFACE = '--color-surface';

const { row, texts } = defineProps<TokenValueProps>();

const derivation = computed(() => row.derivation);

const mix = computed(() =>
  row.derivation?.kind === TokenDerivationKind.Mix ? row.derivation : undefined,
);

const lead = computed(() => {
  switch (row.derivation?.kind) {
    case TokenDerivationKind.Alias:
      return texts.tokenEquals;
    case TokenDerivationKind.Step:
      return texts.tokenStepOf;
    case TokenDerivationKind.Label:
      return texts.tokenLabelOf;
    case TokenDerivationKind.Hover:
      return texts.tokenHoverStepOf;
    case TokenDerivationKind.Pressed:
      return texts.tokenPressedStepOf;
    case TokenDerivationKind.Alpha:
      return texts.tokenAlphaOf;
    default:
      return '';
  }
});

const overText = computed(() => {
  switch (mix.value?.over) {
    case undefined:
      return '';
    case SURFACE:
      return texts.tokenOverSurface;
    default:
      return texts.tokenOver;
  }
});

const overToken = computed(() => (mix.value?.over === SURFACE ? undefined : mix.value?.over));

const formula = computed(() => {
  switch (row.derivation?.kind) {
    case TokenDerivationKind.Mix:
    case TokenDerivationKind.Hover:
    case TokenDerivationKind.Pressed:
    case TokenDerivationKind.Alpha:
      return true;
    case TokenDerivationKind.Alias:
      return row.light.trim() !== `var(${row.derivation.source})`;
    default:
      return false;
  }
});
</script>
