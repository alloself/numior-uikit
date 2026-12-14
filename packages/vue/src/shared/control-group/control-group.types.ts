import type { ComputedRef, MaybeRefOrGetter, ShallowRef } from 'vue';
import type {
  AttrRecord,
  DirectionControl,
  ElementCollection,
  ElementRef,
  ListOrientation,
} from '@numior/primitives';

export type ControlGroupClasses = readonly (string | Readonly<Record<string, boolean>>)[];

export interface ControlGroupMember {
  readonly key: () => string;
  readonly disabled: () => boolean;
}

export interface ControlGroupEdges {
  readonly block: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly startEdge: Readonly<ShallowRef<HTMLElement | null>>;
  readonly endEdge: Readonly<ShallowRef<HTMLElement | null>>;
  readonly enabled: () => boolean;
}

export interface ControlGroupOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly track: Readonly<ShallowRef<HTMLElement | null>>;
  readonly orientation: MaybeRefOrGetter<ListOrientation>;
  readonly selected: (key: string) => boolean;
  readonly chosen: () => boolean;
  readonly roving?: MaybeRefOrGetter<boolean> | undefined;
  readonly edges?: ControlGroupEdges | undefined;
  readonly measure?: (() => void) | undefined;
}

export interface ControlGroupListeners {
  readonly onKeydown: (event: KeyboardEvent) => void;
  readonly onFocusin: (event: FocusEvent) => void;
  readonly onFocusout: (event: FocusEvent) => void;
}

export interface ControlGroup {
  readonly items: ElementCollection<string>;
  readonly direction: DirectionControl;
  readonly listeners: ControlGroupListeners;
  readonly restingKey: ComputedRef<string | undefined>;
  join(member: ControlGroupMember): void;
  tabindexOf(key: string): 0 | -1;
  resting(): HTMLElement | undefined;
  focusResting(): void;
  page(steps: number): void;
}

export interface ButtonGroupJoin<T> {
  readonly value: () => T | undefined;
  readonly disabled: () => boolean;
}

export interface ButtonGroupMembership {
  readonly ref: ComputedRef<ElementRef>;
  readonly dressed: boolean;
  readonly classes: ComputedRef<ControlGroupClasses>;
  readonly attrs: ComputedRef<AttrRecord>;
  press(): void;
}

export interface ButtonGroupContext<T = unknown> {
  join(member: ButtonGroupJoin<T>): ButtonGroupMembership | null;
}
