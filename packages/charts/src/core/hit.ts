import { maxBy } from 'lodash-es';
import {
  type ChartAxis,
  type ChartHit,
  type ChartScene,
  type SceneBar,
  type ScenePoint,
  type SceneRadial,
  type SceneSlice,
} from './chart.types';
import { FULL_TURN, holds } from './geometry';

export interface ScenePosition {
  readonly x: number;
  readonly y: number;
}

export interface SceneAnchor extends ScenePosition {
  readonly along: ChartAxis;
  readonly reach: number;
}

interface NearPoint {
  readonly point: ScenePoint;
  readonly radius: number;
  readonly distance: number;
  readonly reach: number;
}

const POINT_REACH = 24;

const MARKER_REACH = 6;

const nearestIndex = (positions: readonly number[], at: number): number =>
  positions.reduce(
    (best, position, index) =>
      Math.abs(position - at) < Math.abs((positions[best] ?? Infinity) - at) ? index : best,
    0,
  );

const turnAt = (x: number, y: number): number => (Math.atan2(x, -y) + FULL_TURN) % FULL_TURN;

const spokeAt = (
  { cx, cy, radius, angles }: SceneRadial,
  { x, y }: ScenePosition,
): number | undefined =>
  angles.length === 0 || Math.hypot(x - cx, y - cy) > radius + POINT_REACH
    ? undefined
    : Math.round((turnAt(x - cx, y - cy) / FULL_TURN) * angles.length) % angles.length;

const sliceAt = (scene: ChartScene, { x, y }: ScenePosition): SceneSlice | undefined => {
  const cx = scene.plot.x + scene.plot.width / 2;
  const cy = scene.plot.y + scene.plot.height / 2;
  const distance = Math.hypot(x - cx, y - cy);
  const angle = turnAt(x - cx, y - cy);

  return scene.slices.find(
    (slice) =>
      distance >= slice.inner && distance <= slice.outer && angle >= slice.from && angle < slice.to,
  );
};

const isAhead = (left: NearPoint, right: NearPoint): boolean =>
  (left.reach - right.reach || left.radius - right.radius || left.distance - right.distance) < 0;

const pointNear = (
  { points, clip }: ChartScene,
  { x, y }: ScenePosition,
): ScenePoint | undefined => {
  let nearest: NearPoint | undefined;

  for (const point of points) {
    const { radius = 0 } = point;
    const distance = Math.hypot(point.x - x, point.y - y);
    const near = { point, radius, distance, reach: Math.max(distance - radius, 0) };
    const isBehind = nearest !== undefined && isAhead(nearest, near);

    if (near.reach >= POINT_REACH || isBehind || !holds(clip, point)) {
      continue;
    }

    nearest = near;
  }
  return nearest?.point;
};

export const hitAt = (scene: ChartScene, position: ScenePosition): ChartHit | undefined => {
  if (scene.slices.length > 0) {
    const slice = sliceAt(scene, position);

    return slice === undefined ? undefined : { index: slice.index, series: slice.series };
  }
  if (scene.radial !== undefined) {
    const index = spokeAt(scene.radial, position);

    return index === undefined ? undefined : { index, series: undefined };
  }
  if (scene.axis === undefined) {
    const point = pointNear(scene, position);

    return point === undefined ? undefined : { index: point.index, series: point.series };
  }
  if (scene.axis.positions.length === 0 || !holds(scene.plot, position)) {
    return undefined;
  }
  return {
    index: nearestIndex(scene.axis.positions, scene.axis.horizontal ? position.y : position.x),
    series: undefined,
  };
};

export const hitsOf = (scene: ChartScene): ChartHit[] => {
  if (scene.slices.length > 0) {
    return scene.slices.map((slice) => ({ index: slice.index, series: slice.series }));
  }
  if (scene.radial !== undefined) {
    return scene.radial.angles.map((_angle, index) => ({ index, series: undefined }));
  }
  if (scene.axis === undefined) {
    return scene.points.reduce<ChartHit[]>((hits, point) => {
      if (holds(scene.clip, point)) {
        hits.push({ index: point.index, series: point.series });
      }
      return hits;
    }, []);
  }
  return scene.axis.positions.map((_position, index) => ({ index, series: undefined }));
};

const candleReach = ({ candles }: ChartScene, index: number): number =>
  candles.find((candle) => candle.index === index)?.half ?? 0;

const groupReach = (
  bars: readonly SceneBar[],
  position: number,
  horizontal: boolean,
  least: number,
): number =>
  bars.reduce(
    (reach, bar) =>
      Math.max(
        reach,
        horizontal
          ? Math.max(Math.abs(bar.y - position), Math.abs(bar.y + bar.height - position))
          : Math.max(Math.abs(bar.x - position), Math.abs(bar.x + bar.width - position)),
      ),
    least,
  );

const farthest = (
  { points }: ChartScene,
  { cx, cy }: SceneRadial,
  index: number,
): ScenePosition => {
  const point = maxBy(
    points.filter((item) => item.index === index),
    ({ x, y }) => Math.hypot(x - cx, y - cy),
  );

  return { x: point?.x ?? cx, y: point?.y ?? cy };
};

export const anchorOf = (scene: ChartScene, hit: ChartHit): SceneAnchor => {
  const slice = scene.slices.find((item) => item.index === hit.index && item.series === hit.series);

  if (slice !== undefined) {
    return { x: slice.x, y: slice.y, along: 'x', reach: 0 };
  }
  if (scene.radial !== undefined) {
    return { ...farthest(scene, scene.radial, hit.index), along: 'x', reach: MARKER_REACH };
  }
  if (scene.axis === undefined || hit.series !== undefined) {
    const point = scene.points.find(
      (item) => item.index === hit.index && item.series === hit.series,
    );

    return {
      x: point?.x ?? 0,
      y: point?.y ?? 0,
      along: 'x',
      reach: point?.radius ?? MARKER_REACH,
    };
  }

  const position = scene.axis.positions[hit.index] ?? 0;
  const { horizontal } = scene.axis;

  const reach = groupReach(
    scene.bars.filter((bar) => bar.index === hit.index),
    position,
    horizontal,
    candleReach(scene, hit.index),
  );

  return horizontal
    ? { x: scene.plot.x + scene.plot.width / 2, y: position, along: 'y', reach }
    : { x: position, y: scene.plot.y + scene.plot.height / 2, along: 'x', reach };
};
