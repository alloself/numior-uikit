import { createIntent } from '@numior/primitives';
import { watch, type Ref } from 'vue';
import type { CollabAlternative } from '../client/client.types';

const ROW = '.nui-collab-history__alternative';

const TITLE = '.nui-collab-history__title';

export const useAlternativeFocus = (
  panel: Readonly<Ref<HTMLElement | null>>,
  list: () => readonly CollabAlternative[],
): void => {
  const lost = createIntent<number>();

  const rows = (): readonly HTMLElement[] =>
    Array.from(panel.value?.querySelectorAll<HTMLElement>(ROW) ?? []);

  watch(list, (now, was) => {
    const index = rows().findIndex((row) => row.contains(row.ownerDocument.activeElement));
    const held = was[index];

    if (held === undefined || now.some(({ id }) => id === held.id)) {
      return;
    }

    lost.set(index);
  });

  watch(
    list,
    (now) => {
      const index = lost.take();

      if (index === undefined) {
        return;
      }

      const next = rows()[Math.min(index, now.length - 1)]?.querySelector('button');
      const target = next ?? panel.value?.querySelector<HTMLElement>(TITLE);

      target?.focus();
    },
    { flush: 'post' },
  );
};
