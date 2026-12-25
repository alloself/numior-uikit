import { renderToString } from '@vue/test-utils';
import { createSSRApp, nextTick, type Component } from 'vue';

export interface HydratedPage {
  readonly html: string;
  readonly root: HTMLElement;
  readonly unmount: () => void;
}

export interface HydrationProps {
  readonly server?: Record<string, unknown>;
  readonly client?: Record<string, unknown>;
}

export const labelTarget = (html: string): string | undefined => {
  const [, id] = /<label[^>]* for="([^"]+)"/.exec(html) ?? [];
  return id;
};

export const popoverTarget = (html: string): string | undefined => {
  const [, id] = /popovertarget="([^"]+)"/.exec(html) ?? [];
  return id;
};

export const hydrated = async (
  component: Component,
  { server = {}, client = {} }: HydrationProps = {},
): Promise<HydratedPage> => {
  const html = await renderToString(component, { props: server });
  const root = document.body.appendChild(document.createElement('div'));
  const app = createSSRApp(component, client);

  root.innerHTML = html;
  app.mount(root);
  await nextTick();

  return {
    html,
    root,
    unmount: () => {
      app.unmount();
      root.remove();
    },
  };
};
