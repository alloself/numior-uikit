<template>
  <section
    class="nui-not-prose my-6 grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]"
    :aria-label="texts.themeBuilder"
  >
    <div
      role="group"
      :aria-label="texts.themeOptions"
      class="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start"
    >
      <div class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ texts.themePreset }}</span>
        <NuiToggleGroup
          v-model="preset"
          :items="presets"
          :label="texts.themePreset"
          variant="segmented"
          size="sm"
          required
        />
      </div>
      <div class="flex flex-col gap-3">
        <NuiSelect v-model="palette" :options="palettes" :label="texts.themeColor" size="sm">
          <template #option="{ option }">
            <span class="flex items-center gap-2">
              <span
                class="size-3 shrink-0 rounded-full bg-primary"
                :class="paletteClassOf(option.value)"
                :style="swatchStyleOf(option.value)"
              />
              {{ option.label }}
            </span>
          </template>
          <template #value>
            <span class="flex items-center gap-2">
              <span
                class="size-3 shrink-0 rounded-full bg-primary"
                :class="paletteClassOf(choice.palette)"
                :style="swatchStyleOf(choice.palette)"
              />
              {{ paletteLabel }}
            </span>
          </template>
        </NuiSelect>
        <NuiInput
          v-if="isOwnColor"
          v-model="colorCode"
          :label="texts.ownColorCode"
          :description="contrastText"
          :error="codeError"
          autocomplete="off"
          spellcheck="false"
          size="sm"
          @keydown.enter="applyCode"
          @blur="applyCode"
        >
          <template #prefix>
            <input
              v-model="pickedColor"
              type="color"
              :aria-label="texts.ownColorPick"
              :aria-description="contrastText"
              class="block size-5 cursor-pointer appearance-none rounded-sm border bg-transparent p-0 [&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
            />
          </template>
        </NuiInput>
      </div>
      <div class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ texts.themeRadius }}</span>
        <NuiToggleGroup
          v-model="radius"
          :items="radii"
          :label="texts.themeRadius"
          variant="segmented"
          size="sm"
          required
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ texts.themeFont }}</span>
        <NuiToggleGroup
          v-model="font"
          :items="fonts"
          :label="texts.themeFont"
          variant="segmented"
          size="sm"
          required
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ texts.theme }}</span>
        <NuiToggleGroup
          v-model="scheme"
          :items="schemes"
          :label="texts.theme"
          variant="segmented"
          size="sm"
          required
        />
      </div>
      <NuiButton icon="code" @click="exporting = true">{{ texts.themeCode }}</NuiButton>
    </div>
    <div class="relative min-w-0">
      <FrameCorners />
      <div class="overflow-hidden rounded-lg border">
        <div
          role="region"
          :aria-label="texts.themePreview"
          class="nui-theme--accent bg-surface p-4 font-sans text-foreground sm:p-6"
          :class="schemeClass"
          :style="previewStyle"
        >
          <component :is="preview" />
          <template v-if="isOwnColor">
            <span
              v-for="{ value } in schemes"
              ref="probes"
              :key="value"
              hidden
              :class="`nui-theme--${value}`"
            >
              <span
                v-for="fill in LABELLED_FILLS"
                :key="fill"
                class="text-primary-foreground"
                :class="fill"
              />
            </span>
          </template>
        </div>
      </div>
    </div>
    <NuiDialog
      v-model:open="exporting"
      :title="texts.themeCode"
      :description="texts.themeCodeLead"
      size="lg"
    >
      <div class="flex flex-col gap-4">
        <NuiCode :code="css" language="css" copyable />
        <template v-if="fontPackage">
          <p class="m-0 text-sm">{{ texts.themeFontLead }}</p>
          <NuiCode :code="`pnpm add ${fontPackage}`" language="bash" copyable />
          <InlineText :text="texts.themeFontImport" class="text-sm" />
          <NuiCode :code="`import '${fontPackage}';`" language="ts" copyable />
        </template>
      </div>
    </NuiDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import {
  NuiButton,
  NuiCode,
  NuiDialog,
  NuiInput,
  NuiSelect,
  NuiToggleGroup,
  useColorScheme,
  type NuiOption,
  type NuiToggleItem,
  type ResolvedColorScheme,
} from '@numior/vue';
import { NUMIOR_PALETTE } from '../composables/use-accent';
import { useLabelContrast } from '../composables/use-label-contrast';
import { paletteClassOf } from '../frame-theme';
import { DEFAULT_OWN_COLOR, ENOUGH_WCAG, hexColorOf } from '../own-color';
import { FONT_PACKAGES, OWN_PALETTE } from '../theme-builder';
import { themeModel } from '../theme-sources';
import {
  DocsAccent,
  ThemeFont,
  ThemePreset,
  type ThemeBuilderProps,
  type ThemeChoice,
} from '../theme.types';
import FrameCorners from './FrameCorners.vue';
import InlineText from './InlineText.vue';

const REM_PX = 16;
const LABELLED_FILLS = ['bg-primary', 'bg-primary-hover', 'bg-primary-pressed'];

const CONTRAST_FORMAT = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  roundingMode: 'floor',
} as const;

const { preview, texts, locale } = defineProps<ThemeBuilderProps>();

const site = useColorScheme();

const choice = ref<ThemeChoice>(themeModel.presets.numior);
const pickedScheme = ref<ResolvedColorScheme>();
const exporting = ref(false);
const ownColor = ref(DEFAULT_OWN_COLOR);
const colorCode = ref(DEFAULT_OWN_COLOR);
const isCodeWrong = ref(false);
const probes = useTemplateRef<HTMLElement[]>('probes');

const preset = computed<ThemePreset | null>({
  get: () => choice.value.preset,
  set: (value) => {
    if (value === null) {
      return;
    }

    choice.value = themeModel.presets[value];
  },
});

const takeColor = (color: string): void => {
  ownColor.value = color;
  colorCode.value = color;
  isCodeWrong.value = false;
};

const applyCode = (): void => {
  const color = hexColorOf(colorCode.value);

  if (color === undefined) {
    isCodeWrong.value = true;

    return;
  }

  takeColor(color);
};

const palette = computed<string | null>({
  get: () => choice.value.palette,
  set: (value) => {
    choice.value = { ...choice.value, palette: value ?? NUMIOR_PALETTE };
    takeColor(ownColor.value);
  },
});

const isOwnColor = computed(() => choice.value.palette === OWN_PALETTE);

const pickedColor = computed<string>({ get: () => ownColor.value, set: takeColor });
const codeError = computed(() => (isCodeWrong.value ? texts.ownColorError : undefined));

const swatchStyleOf = (value: string): Readonly<Record<string, string>> | undefined =>
  value === OWN_PALETTE ? { backgroundColor: ownColor.value } : undefined;

const radius = computed<string | null>({
  get: () => choice.value.radius,
  set: (value) => {
    if (value === null) {
      return;
    }

    choice.value = { ...choice.value, radius: value };
  },
});

const font = computed<ThemeFont | null>({
  get: () => choice.value.font,
  set: (value) => {
    if (value === null) {
      return;
    }

    choice.value = { ...choice.value, font: value };
  },
});

const scheme = computed<ResolvedColorScheme>({
  get: () => pickedScheme.value ?? site.resolved.value,
  set: (value) => {
    pickedScheme.value = value;
  },
});

const schemeClass = computed(() =>
  pickedScheme.value === undefined ? undefined : `nui-theme--${pickedScheme.value}`,
);

const presets = computed<readonly NuiToggleItem<ThemePreset>[]>(() =>
  Object.values(ThemePreset).map((value) => ({ value, label: texts.themePresets[value] })),
);

const palettes = computed<readonly NuiOption<string>[]>(() => [
  { value: NUMIOR_PALETTE, label: 'Numior' },
  ...Object.values(DocsAccent).map((value) => ({ value, label: texts.accents[value] })),
  { value: OWN_PALETTE, label: texts.ownColor },
]);

const paletteLabel = computed(
  () => palettes.value.find((option) => option.value === choice.value.palette)?.label ?? '',
);

const radii = computed<readonly NuiToggleItem<string>[]>(() =>
  themeModel.radii.map((value) => ({
    value,
    label: String(Number.parseFloat(value) * REM_PX),
  })),
);

const fonts = computed<readonly NuiToggleItem<ThemeFont>[]>(() =>
  Object.values(ThemeFont).map((value) => ({ value, label: texts.themeFonts[value] })),
);

const schemes = computed<readonly NuiToggleItem<ResolvedColorScheme>[]>(() => [
  { value: 'light', label: texts.light },
  { value: 'dark', label: texts.dark },
]);

const theme = computed<ThemeChoice>(() => ({ ...choice.value, color: ownColor.value }));
const previewStyle = computed(() => themeModel.preview(theme.value));
const css = computed(() => themeModel.css(theme.value));
const fontPackage = computed(() => FONT_PACKAGES[choice.value.font]);

const contrasts = useLabelContrast(probes, previewStyle);

const contrastText = computed(() => {
  if (isCodeWrong.value) {
    return undefined;
  }

  const format = new Intl.NumberFormat(locale, CONTRAST_FORMAT);

  const numbers = schemes.value.flatMap(({ label }, at) => {
    const contrast = contrasts.value[at];

    return contrast === undefined
      ? []
      : [`${label}: WCAG ${format.format(contrast.wcag)}, APCA ${format.format(contrast.apca)}.`];
  });

  if (numbers.length === 0) {
    return undefined;
  }

  const isLow = contrasts.value.some(
    (contrast) => contrast !== undefined && contrast.wcag < ENOUGH_WCAG,
  );

  return [texts.labelContrast, ...numbers, ...(isLow ? [texts.labelContrastLow] : [])].join(' ');
});
</script>
