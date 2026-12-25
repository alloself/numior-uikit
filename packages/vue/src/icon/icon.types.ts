import type { IconSource } from '@numior/primitives';
import type { Component } from 'vue';

export interface NuiIconProps {
  icon?: IconSource | undefined;
  transform?: NuiIconTransform | undefined;
  filled?: boolean | undefined;
  swap?: boolean | undefined;
}

export interface NuiIconSwapProps {
  glyph: Component | undefined;
}

export interface NuiIconTransform {
  readonly rotate?: number | undefined;
  readonly scale?: number | undefined;
}
