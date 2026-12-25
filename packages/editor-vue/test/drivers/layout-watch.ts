import { promiseTimeout } from '@vueuse/core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { vi } from 'vite-plus/test';
import { nextTick } from 'vue';
import LayoutScene from '../fixtures/LayoutScene.vue';
import { FakeIntersections } from '../support/intersections';

interface Motion {
  frames: number;
  iterations: number;
}

class LineObserver implements ResizeObserver {
  static readonly all = new Set<LineObserver>();

  readonly watched = new Set<Element>();

  constructor(private readonly report: ResizeObserverCallback) {
    LineObserver.all.add(this);
  }

  static moved(element: Element): void {
    LineObserver.all.forEach((observer) => {
      if (!observer.watched.has(element)) {
        return;
      }

      observer.report([], observer);
    });
  }

  static watches(element: Element): boolean {
    return [...LineObserver.all].some(({ watched }) => watched.has(element));
  }

  observe(element: Element): void {
    this.watched.add(element);
  }

  unobserve(element: Element): void {
    this.watched.delete(element);
  }

  disconnect(): void {
    this.watched.clear();
  }
}

const nextPaint = async (): Promise<void> => {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

  await promiseTimeout(0);
};

export class LayoutWatchDriver {
  private heard = 0;
  private standing = true;
  private stop: (() => void) | undefined;
  private leaveLine: (() => void) | undefined;

  private constructor(
    private readonly wrapper: VueWrapper<InstanceType<typeof LayoutScene>>,
    private readonly motion: Motion,
    private readonly sight: FakeIntersections,
  ) {}

  static async mount(): Promise<LayoutWatchDriver> {
    const motion: Motion = { frames: 0, iterations: 1 };
    const sight = new FakeIntersections();

    LineObserver.all.clear();
    vi.stubGlobal('ResizeObserver', LineObserver);
    sight.install();

    const wrapper = mount(LayoutScene, { attachTo: document.body });

    Object.defineProperty(wrapper.get('.layout-scene__content').element, 'getAnimations', {
      configurable: true,
      value: () => {
        if (motion.frames === 0) {
          return [];
        }

        motion.frames -= 1;

        return [
          {
            playState: 'running',
            effect: { getComputedTiming: () => ({ iterations: motion.iterations }) },
          },
        ];
      },
    });

    await nextTick();

    return new LayoutWatchDriver(wrapper, motion, sight);
  }

  private get line(): HTMLElement {
    return this.wrapper.get<HTMLElement>('.layout-scene__line').element;
  }

  get calls(): number {
    return this.heard;
  }

  listen(): void {
    this.stop = this.wrapper.vm.watchLayout(() => {
      this.heard += 1;
    });
  }

  leave(): void {
    this.stop?.();
  }

  get followed(): boolean {
    return LineObserver.watches(this.line);
  }

  async standAtLine(): Promise<void> {
    const stop = this.wrapper.vm.watchLayout(() => {
      if (!this.standing) {
        return;
      }

      this.wrapper.vm.follow(this.line);
    });

    this.wrapper.vm.follow(this.line);
    this.leaveLine = stop;
    await this.showLine();
    await nextPaint();
    this.heard = 0;
  }

  async showLine(): Promise<void> {
    this.sight.cross(this.line);
    await nextPaint();
  }

  async hideLine(): Promise<void> {
    this.sight.cross(this.line, false);
    await nextPaint();
  }

  async scrollText(): Promise<void> {
    this.wrapper.get('.layout-scene__content').element.dispatchEvent(new Event('scroll'));
    await nextPaint();
  }

  async standElsewhere(): Promise<void> {
    this.standing = false;
    await this.shiftLine();
  }

  async moveLineBySheet(): Promise<void> {
    LineObserver.moved(this.line);
    await nextPaint();
  }

  async shiftLine(): Promise<void> {
    this.line.classList.toggle('layout-scene__line--pushed');
    await nextPaint();
  }

  async retype(text: string): Promise<void> {
    const [first] = this.line.childNodes;

    if (first instanceof Text) {
      first.data = text;
    }

    await nextPaint();
  }

  async addBar(): Promise<void> {
    this.wrapper.element.prepend(document.createElement('div'));
    await nextPaint();
  }

  async startTransition(): Promise<void> {
    this.line.dispatchEvent(new Event('transitionrun', { bubbles: true }));
    await nextPaint();
  }

  async loadPicture(): Promise<void> {
    this.wrapper.get('.layout-scene__picture').element.dispatchEvent(new Event('load'));
    await nextPaint();
  }

  async glideLine(frames: number, iterations = 1): Promise<void> {
    this.motion.frames = frames;
    this.motion.iterations = iterations;
    this.line.classList.toggle('layout-scene__line--gliding');
    await nextPaint();
  }

  async paint(): Promise<void> {
    await nextPaint();
  }

  unmount(): void {
    this.leaveLine?.();
    this.wrapper.unmount();
    this.sight.restore();
    vi.unstubAllGlobals();
  }
}
