import type { FloatingPlacement } from '@numior/primitives';
import type { App, Directive } from 'vue';
import type { NuiTriggerRef } from '../shared/trigger-ref';

export type NuiTooltipDirective = Directive<
  HTMLElement,
  string | undefined,
  string,
  FloatingPlacement
>;

export interface TooltipDirectiveView {
  readonly id: string;
  readonly host: HTMLElement;
  readonly anchor: HTMLElement;
  text: string;
  placement: FloatingPlacement | undefined;
}

export interface TooltipLayer {
  readonly key: object;
  readonly app: App;
  readonly root: HTMLElement;
  readonly views: TooltipDirectiveView[];
}

export interface TooltipDirectiveState {
  readonly layer: TooltipLayer;
  readonly view: TooltipDirectiveView;
}

export interface NuiTooltipLayerProps {
  views: readonly TooltipDirectiveView[];
}

export interface NuiTooltipProps {
  id?: string | undefined;
  placement?: FloatingPlacement | undefined;
  offset?: number | undefined;
  openDelay?: number | undefined;
  closeDelay?: number | undefined;
  disabled?: boolean | undefined;
  anchor?: HTMLElement | NuiTooltipTargets | null | undefined;
}

export interface NuiTooltipTargets {
  readonly within?: HTMLElement | null | undefined;
  readonly selector: string;
  readonly when?: ((target: HTMLElement) => boolean) | undefined;
}

export interface NuiTooltipTriggerAttrs {
  readonly 'aria-describedby': string | undefined;
  readonly ref: NuiTriggerRef;
  readonly onPointerenter: (event: PointerEvent) => void;
  readonly onPointerleave: () => void;
  readonly onPointerdown: () => void;
  readonly onFocus: () => void;
  readonly onBlur: () => void;
}

export interface NuiTooltipTargetsAttrs {
  readonly ref: NuiTriggerRef;
  readonly onPointerover: (event: PointerEvent) => void;
  readonly onPointerout: (event: PointerEvent) => void;
  readonly onPointerdown: () => void;
  readonly onFocusin: (event: FocusEvent) => void;
  readonly onFocusout: (event: FocusEvent) => void;
}

export interface NuiTooltipTriggerSlot {
  readonly attrs: NuiTooltipTriggerAttrs | NuiTooltipTargetsAttrs;
  readonly open: boolean;
}

export interface NuiTooltipContentSlot {
  readonly target: HTMLElement | null;
}
