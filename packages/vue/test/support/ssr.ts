import { renderToString } from '@vue/test-utils';
import { createSSRApp, nextTick, type Component } from 'vue';

export interface HydratedPage {
  readonly html: string;
  readonly root: HTMLElement;
  readonly warnings: readonly string[];
  readonly unmount: () => void;
}

export const labelTarget = (html: string): string | undefined => {
  const [, id] = /<label[^>]* for="([^"]+)"/.exec(html) ?? [];
  return id;
};

export const popoverTarget = (html: string): string | undefined => {
  const [, id] = /popovertarget="([^"]+)"/.exec(html) ?? [];
  return id;
};

export const hydrated = async (component: Component): Promise<HydratedPage> => {
  const html = await renderToString(component);
  const root = document.body.appendChild(document.createElement('div'));
  const warnings: string[] = [];
  const app = createSSRApp(component);

  app.config.warnHandler = (message) => {
    warnings.push(message);
  };

  root.innerHTML = html;
  app.mount(root);
  await nextTick();

  return {
    html,
    root,
    warnings,
    unmount: () => {
      app.unmount();
      root.remove();
    },
  };
};
