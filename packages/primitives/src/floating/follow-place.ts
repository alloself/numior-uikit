import { autoUpdate } from '@floating-ui/dom';

const STILL = { ancestorScroll: false, ancestorResize: false };

export const followPlace = (element: HTMLElement, onMove: () => void): (() => void) => {
  if (typeof IntersectionObserver !== 'function') {
    return autoUpdate(element, null, onMove, STILL);
  }

  let stop: (() => void) | undefined;

  const leave = (): void => {
    stop?.();
    stop = undefined;
  };

  const sight = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);

    if (entry === undefined || entry.isIntersecting === (stop !== undefined)) {
      return;
    }

    if (entry.isIntersecting) {
      stop = autoUpdate(element, null, onMove, STILL);
    } else {
      leave();
      onMove();
    }
  });

  sight.observe(element);

  return () => {
    sight.disconnect();
    leave();
  };
};
