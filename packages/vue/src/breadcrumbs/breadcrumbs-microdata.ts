import type { NuiBreadcrumbItem } from './breadcrumbs.types';

export const BREADCRUMB_LIST_SCOPE = {
  itemscope: true,
  itemtype: 'https://schema.org/BreadcrumbList',
} as const;

export const LIST_ITEM_SCOPE = {
  itemprop: 'itemListElement',
  itemscope: true,
  itemtype: 'https://schema.org/ListItem',
} as const;

export const hasDestination = (item: NuiBreadcrumbItem): boolean =>
  item.href !== undefined || item.to !== undefined;
