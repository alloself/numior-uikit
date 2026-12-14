import { createApp, shallowReactive, type AppContext, type DirectiveBinding } from 'vue';
import type { FloatingPlacement } from '@numior/primitives';
import NuiTooltipLayer from './NuiTooltipLayer.vue';
import type {
  NuiTooltipDirective,
  TooltipDirectiveState,
  TooltipDirectiveView,
  TooltipLayer,
} from './tooltip.types';

type TooltipBinding = DirectiveBinding<string | undefined, string, FloatingPlacement>;

const HOST_CLASS = 'nui-tooltip-host';

const DESCRIBED_BY = 'aria-describedby';

const TOKENS = /\s+/u;

const WITHOUT_APP = {};

const states = new WeakMap<HTMLElement, TooltipDirectiveState>();

const layers = new WeakMap<object, TooltipLayer>();

let created = 0;

const nextId = (): string => {
  created += 1;
  return `nui-tooltip-${created}`;
};

const appContextOf = ({ instance }: TooltipBinding): AppContext | null =>
  instance !== null && '$' in instance ? instance.$.appContext : null;

const textOf = ({ value }: TooltipBinding): string => value ?? '';

const describe = (el: HTMLElement, id: string, described: boolean): void => {
  const others = (el.getAttribute(DESCRIBED_BY) ?? '')
    .split(TOKENS)
    .filter((token) => token !== '' && token !== id);

  const tokens = described ? [...others, id] : others;

  if (tokens.length === 0) {
    el.removeAttribute(DESCRIBED_BY);
    return;
  }
  el.setAttribute(DESCRIBED_BY, tokens.join(' '));
};

const openLayer = (context: AppContext | null): TooltipLayer => {
  const views = shallowReactive<TooltipDirectiveView[]>([]);
  const app = createApp(NuiTooltipLayer, { views });
  const root = document.body.appendChild(document.createElement('div'));
  const provides = context?.provides ?? {};

  for (const key of Reflect.ownKeys(provides)) {
    app.provide(key, provides[key]);
  }
  if (context?.config.errorHandler !== undefined) {
    app.config.errorHandler = context.config.errorHandler;
  }
  root.className = HOST_CLASS;
  app.mount(root);

  const layer = { key: context ?? WITHOUT_APP, app, root, views };

  layers.set(layer.key, layer);
  return layer;
};

const closeLayer = (layer: TooltipLayer): void => {
  if (layer.views.length > 0) {
    return;
  }
  layer.app.unmount();
  layer.root.remove();
  layers.delete(layer.key);
};

const attach = (el: HTMLElement, binding: TooltipBinding): void => {
  const context = appContextOf(binding);
  const layer = layers.get(context ?? WITHOUT_APP) ?? openLayer(context);
  const host = document.createElement('span');

  host.className = HOST_CLASS;
  el.after(host);

  const view = shallowReactive<TooltipDirectiveView>({
    id: nextId(),
    host,
    anchor: el,
    text: textOf(binding),
    placement: binding.arg,
  });

  layer.views.push(view);
  states.set(el, { layer, view });
  describe(el, view.id, view.text !== '');
};

const update = (el: HTMLElement, binding: TooltipBinding): void => {
  const state = states.get(el);

  if (state === undefined) {
    return;
  }
  state.view.text = textOf(binding);
  state.view.placement = binding.arg;
  describe(el, state.view.id, state.view.text !== '');
};

const detach = (el: HTMLElement): void => {
  const state = states.get(el);

  if (state === undefined) {
    return;
  }
  const { layer, view } = state;

  layer.views.splice(layer.views.indexOf(view), 1);
  view.host.remove();
  describe(el, view.id, false);
  states.delete(el);
  closeLayer(layer);
};

export const vNuiTooltip: NuiTooltipDirective = {
  mounted: attach,
  updated: update,
  unmounted: detach,
};
