import { inject, provide, type InjectionKey } from 'vue';
import type { ButtonGroupContext } from './control-group.types';

const BUTTON_GROUP_KEY: InjectionKey<ButtonGroupContext> = Symbol('nui:button-group');

export const provideButtonGroup = <T>(context: ButtonGroupContext<T>): void => {
  provide(BUTTON_GROUP_KEY, context);
};

export const useButtonGroup = (): ButtonGroupContext | null => inject(BUTTON_GROUP_KEY, null);
