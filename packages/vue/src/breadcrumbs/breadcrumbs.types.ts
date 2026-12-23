import type { NuiRouteLocation } from '../shared/destination';
import type { Component } from 'vue';
import type { IconSource } from '@numior/primitives';

export type BreadcrumbEntryKind = (typeof BreadcrumbEntryKind)[keyof typeof BreadcrumbEntryKind];

export interface NuiBreadcrumbItem {
  readonly label: string;
  readonly href?: string | undefined;
  readonly to?: NuiRouteLocation | undefined;
  readonly icon?: IconSource | undefined;
}

export interface NuiBreadcrumbsProps {
  items: readonly NuiBreadcrumbItem[];
  maxItems?: number | undefined;
  separator?: IconSource | undefined;
  label?: string | undefined;
  moreLabel?: string | undefined;
  as?: string | Component | undefined;
  microdata?: boolean | undefined;
}

export interface NuiBreadcrumbsItemSlot {
  readonly item: NuiBreadcrumbItem;
  readonly index: number;
  readonly current: boolean;
}

export const BreadcrumbEntryKind = { Item: 'item', More: 'more' } as const;
