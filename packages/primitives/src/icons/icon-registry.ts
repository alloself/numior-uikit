import {
  defineAsyncComponent,
  inject,
  markRaw,
  provide,
  type Component,
  type InjectionKey,
} from 'vue';
import type { iconAliases } from './icon-aliases';

export type IconAlias = keyof typeof iconAliases;

export type IconSource = IconAlias | Component;

export type IconRegistry = Readonly<Partial<Record<IconAlias, Component>>>;

export type IconLoader = () => Promise<Component | { default: Component }>;

interface LazyGlyph {
  readonly loader: IconLoader;
  glyph: Component | undefined;
  loading: Promise<Component> | undefined;
}

export const ICONS_KEY: InjectionKey<IconRegistry> = Symbol('nui:icons');

const EMPTY: IconRegistry = Object.freeze({});

export const provideIcons = (registry: IconRegistry): IconRegistry => {
  const merged: IconRegistry = { ...inject(ICONS_KEY, EMPTY), ...registry };
  provide(ICONS_KEY, merged);
  return merged;
};

export const useIcons = (): IconRegistry => {
  return inject(ICONS_KEY, EMPTY);
};

const isModule = (loaded: Component | { default: Component }): loaded is { default: Component } =>
  'default' in loaded;

const readGlyph = async (lazy: LazyGlyph): Promise<Component> => {
  try {
    const loaded = await lazy.loader();
    const glyph = isModule(loaded) ? loaded.default : loaded;

    lazy.glyph = glyph;

    return glyph;
  } catch (error) {
    lazy.loading = undefined;
    throw error;
  }
};

const loadGlyph = (lazy: LazyGlyph): Promise<Component> => {
  lazy.loading ??= readGlyph(lazy);

  return lazy.loading;
};

const lazyGlyphs = new WeakMap<Component, LazyGlyph>();

export const lazyIcon = (loader: IconLoader): Component => {
  const lazy: LazyGlyph = { loader, glyph: undefined, loading: undefined };

  const icon = markRaw(
    defineAsyncComponent<Component>({
      loader: () => loadGlyph(lazy),
      suspensible: false,
    }),
  );

  lazyGlyphs.set(icon, lazy);

  return icon;
};

export const loadedIcon = (icon: Component | undefined): Component | undefined => {
  const lazy = icon === undefined ? undefined : lazyGlyphs.get(icon);

  return lazy === undefined ? icon : lazy.glyph;
};

export const loadIcon = async (icon: Component): Promise<Component> => {
  const lazy = lazyGlyphs.get(icon);

  return lazy === undefined ? icon : loadGlyph(lazy);
};

export const iconPending = (icon: Component | undefined): boolean =>
  icon !== undefined && loadedIcon(icon) === undefined;
