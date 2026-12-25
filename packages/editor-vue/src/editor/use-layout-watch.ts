import { followPlace } from '@numior/primitives';
import { useEventListener, useMutationObserver, useResizeObserver } from '@vueuse/core';
import { onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue';
import { PlayState } from './editor.types';

export interface LayoutWatch {
  readonly watch: (listener: () => void) => () => void;
  readonly follow: (line: HTMLElement) => void;
}

const LOOK = ['class', 'style', 'dir', 'hidden', 'open'];

const isPassing = (animation: Animation): boolean =>
  animation.playState === PlayState.Running &&
  animation.effect?.getComputedTiming().iterations !== Infinity;

export const useLayoutWatch = (
  frame: MaybeRefOrGetter<HTMLElement | null>,
  content: MaybeRefOrGetter<HTMLElement | null>,
): LayoutWatch => {
  const listeners = new Set<() => void>();
  const lines = new Map<HTMLElement, () => void>();
  const read = new Set<HTMLElement>();

  let pending: number | undefined;

  const inMotion = (): boolean => {
    const element = toValue(content);

    return (
      typeof element?.getAnimations === 'function' &&
      element.getAnimations({ subtree: true }).some(isPassing)
    );
  };

  const leaveUnread = (): void => {
    lines.forEach((stop, line) => {
      if (read.has(line)) {
        return;
      }

      stop();
      lines.delete(line);
    });
  };

  const schedule = (): void => {
    pending ??= requestAnimationFrame(() => {
      pending = undefined;
      read.clear();

      listeners.forEach((listener) => {
        listener();
      });

      leaveUnread();

      if (listeners.size === 0 || !inMotion()) {
        return;
      }

      schedule();
    });
  };

  const announce = (): void => {
    if (listeners.size === 0) {
      return;
    }

    schedule();
  };

  useResizeObserver(content, announce);

  useMutationObserver(frame, announce, { childList: true, subtree: true });

  useMutationObserver(content, announce, {
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: LOOK,
  });

  useEventListener(content, ['transitionrun', 'animationstart'], announce, { passive: true });

  useEventListener(content, ['load', 'scroll'], announce, { capture: true, passive: true });

  useEventListener(() => toValue(content)?.ownerDocument.fonts, 'loadingdone', announce, {
    passive: true,
  });

  onScopeDispose(() => {
    listeners.clear();
    read.clear();
    leaveUnread();

    if (pending === undefined) {
      return;
    }

    cancelAnimationFrame(pending);
  });

  return {
    watch: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);

        if (listeners.size > 0) {
          return;
        }

        read.clear();
        leaveUnread();
      };
    },
    follow: (line) => {
      read.add(line);

      if (listeners.size === 0 || lines.has(line)) {
        return;
      }

      lines.set(line, followPlace(line, schedule));
    },
  };
};
