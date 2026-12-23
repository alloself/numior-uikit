import {
  computed,
  inject,
  provide,
  toValue,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue';

export const MICRODATA_KEY: InjectionKey<ComputedRef<boolean | undefined>> =
  Symbol('nui:microdata');

export const provideMicrodata = (enabled: MaybeRefOrGetter<boolean | undefined>): void => {
  provide(
    MICRODATA_KEY,
    computed(() => toValue(enabled)),
  );
};

export const useMicrodata = (own?: MaybeRefOrGetter<boolean | undefined>): ComputedRef<boolean> => {
  const configured = inject(MICRODATA_KEY, null);

  return computed(() => toValue(own) ?? configured?.value ?? false);
};
