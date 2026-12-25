<template>
  <div class="nui-chart__scene" :style="sceneStyle" aria-hidden="true">
    <svg
      class="nui-chart__svg"
      :width="scene.width"
      :height="scene.height"
      :viewBox="`0 0 ${scene.width} ${scene.height}`"
      focusable="false"
    >
      <path v-if="grid !== ''" class="nui-chart__line nui-chart__line--grid" :d="grid" />
      <path
        v-for="{ role, d } in webs"
        :key="`web-${role}`"
        class="nui-chart__web"
        :class="`nui-chart__line--${role}`"
        :d="d"
      />
      <path
        v-for="slice in scene.slices"
        :key="`slice-${slice.series}-${slice.index}`"
        class="nui-chart__slice"
        :class="sliceClass(slice)"
        :d="slice.path"
      />
      <clipPath v-if="scene.clip" :id="clipId">
        <rect
          :x="scene.clip.x"
          :y="scene.clip.y"
          :width="scene.clip.width"
          :height="scene.clip.height"
        />
      </clipPath>
      <g :clip-path="clip">
        <path
          v-for="(area, index) in areas"
          :key="`area-${area.series}-${index}`"
          class="nui-chart__area"
          :class="`nui-chart__area--slot-${area.slot}`"
          :d="area.d"
        />
        <path
          v-for="bar in scene.bars"
          :key="`${bar.series}-${bar.index}`"
          class="nui-chart__bar"
          :class="barClass(bar)"
          :d="bar.path"
        />
        <path
          v-for="candle in scene.candles"
          :key="`candle-${candle.index}`"
          class="nui-chart__candle"
          :class="candleClass(candle)"
          :d="candle.path"
        />
      </g>
      <line
        v-for="(line, index) in baselines"
        :key="`baseline-${index}`"
        class="nui-chart__line nui-chart__line--baseline"
        :x1="line.x1"
        :y1="line.y1"
        :x2="line.x2"
        :y2="line.y2"
      />
      <g :clip-path="clip">
        <path
          v-for="(stroke, index) in strokes"
          :key="`stroke-${stroke.series}-${index}`"
          class="nui-chart__stroke"
          :class="`nui-chart__stroke--slot-${stroke.slot}`"
          :d="stroke.d"
        />
        <path
          v-for="(bridge, index) in bridges"
          :key="`gap-${bridge.series}-${index}`"
          class="nui-chart__stroke nui-chart__stroke--gap"
          :class="`nui-chart__stroke--slot-${bridge.slot}`"
          :d="bridge.d"
        />
      </g>
      <line
        v-if="crosshair !== undefined"
        class="nui-chart__crosshair"
        :class="{ 'nui-chart__crosshair--slanted': scene.radial !== undefined }"
        :x1="crosshair.x1"
        :y1="crosshair.y1"
        :x2="crosshair.x2"
        :y2="crosshair.y2"
      />
      <circle
        v-for="point in markers"
        :key="`point-${point.series}-${point.index}`"
        class="nui-chart__point"
        :class="pointClass(point)"
        :cx="point.x"
        :cy="point.y"
        :r="radiusOf(point)"
      />
    </svg>
    <div class="nui-chart__labels">
      <span
        v-for="(text, index) in labels"
        :key="`text-${index}`"
        class="nui-chart__text"
        :class="text.classes"
        :style="text.style"
        >{{ text.text }}</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { sortBy } from 'lodash-es';
import { computed, useId } from 'vue';
import type { SceneBar, SceneCandle, SceneLine, ScenePoint, SceneSlice } from '../core';
import type { NuiChartSceneProps } from './chart.types';
import { SceneLineRole, ScenePathRole } from '../core/chart.types';
import { holds } from '../core/geometry';

type SceneSpan = Omit<SceneLine, 'role'>;

const WEB_ROLES = [SceneLineRole.Grid, SceneLineRole.Baseline] as const;

const { scene, focus, fontSize } = defineProps<NuiChartSceneProps>();

const clipId = useId();

const clip = computed(() => (scene.clip === undefined ? undefined : `url(#${clipId})`));

const sceneStyle = computed(() => ({
  '--_scene-width': String(scene.width),
  '--_font-size': String(fontSize),
}));

const labels = computed(() =>
  scene.texts.map((text) => ({
    text: text.text,
    classes: [
      `nui-chart__text--${text.role}`,
      `nui-chart__text--anchor-${text.anchor}`,
      `nui-chart__text--baseline-${text.baseline}`,
    ],
    style: {
      '--_x': String(text.x),
      '--_y': String(text.y),
      '--_rotate': text.rotate === undefined ? undefined : `${String(text.rotate)}deg`,
    },
  })),
);

const areas = computed(() => scene.paths.filter((path) => path.role === ScenePathRole.Area));
const strokes = computed(() => scene.paths.filter((path) => path.role === ScenePathRole.Line));
const bridges = computed(() => scene.paths.filter((path) => path.role === ScenePathRole.Gap));
const grouped = computed(() => scene.axis !== undefined || scene.radial !== undefined);

const active = (point: ScenePoint): boolean =>
  focus !== undefined &&
  point.index === focus.index &&
  (focus.series === undefined ? grouped.value : point.series === focus.series);

const radiusOf = (point: ScenePoint): number => point.radius ?? (active(point) ? 5 : 4);

const visible = computed(() => scene.points.filter((point) => holds(scene.clip, point)));

const layered = computed(() =>
  visible.value.some((point) => point.radius !== undefined)
    ? sortBy(visible.value, (point) => -(point.radius ?? 0))
    : visible.value,
);

const markers = computed(() => layered.value.filter((point) => point.marker || active(point)));

const crosshair = computed((): SceneSpan | undefined => {
  if (focus === undefined) {
    return undefined;
  }

  const { axis, radial, plot, bars, candles } = scene;
  const angle = radial?.angles[focus.index];

  if (radial !== undefined && angle !== undefined) {
    return {
      x1: radial.cx,
      y1: radial.cy,
      x2: radial.cx + radial.radius * Math.sin(angle),
      y2: radial.cy - radial.radius * Math.cos(angle),
    };
  }

  const position = axis?.positions[focus.index];

  return position === undefined || bars.length > 0 || candles.length > 0
    ? undefined
    : { x1: position, y1: plot.y, x2: position, y2: plot.y + plot.height };
});

const barClass = (bar: SceneBar): string[] =>
  focus === undefined || bar.index === focus.index
    ? [`nui-chart__bar--slot-${bar.slot}`]
    : [`nui-chart__bar--slot-${bar.slot}`, 'nui-chart__bar--muted'];

const candleClass = (candle: SceneCandle): Record<string, boolean> => ({
  [`nui-chart__candle--slot-${candle.slot}`]: true,
  'nui-chart__candle--falling': candle.falling,
  'nui-chart__candle--muted': focus !== undefined && candle.index !== focus.index,
});

const sliceClass = (slice: SceneSlice): string[] =>
  focus === undefined || (slice.index === focus.index && slice.series === focus.series)
    ? [`nui-chart__slice--slot-${slice.slot}`]
    : [`nui-chart__slice--slot-${slice.slot}`, 'nui-chart__slice--muted'];

const pointClass = (point: ScenePoint): Record<string, boolean> => ({
  [`nui-chart__point--slot-${point.slot}`]: true,
  'nui-chart__point--bubble': point.radius !== undefined,
  'nui-chart__point--active': active(point),
  'nui-chart__point--muted': focus?.series !== undefined && !grouped.value && !active(point),
});

const grid = computed(() =>
  scene.lines.reduce(
    (path, { role, x1, y1, x2, y2 }) =>
      role === SceneLineRole.Grid ? `${path}M${x1} ${y1}L${x2} ${y2}` : path,
    '',
  ),
);

const webs = computed(() =>
  WEB_ROLES.flatMap((role) => {
    const rings = scene.radial?.rings ?? [];
    const d = rings.reduce((path, ring) => (ring.role === role ? path + ring.d : path), '');

    return d === '' ? [] : [{ role, d }];
  }),
);

const baselines = computed(() =>
  scene.lines.filter((line) => line.role === SceneLineRole.Baseline),
);
</script>
