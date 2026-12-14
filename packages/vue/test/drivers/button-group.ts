import { mount, type DOMWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import type { NuiButtonGroupProps } from '../../src';
import ButtonGroupScene from '../fixtures/ButtonGroupScene.vue';
import { ComponentDriver, emittedStrings } from './component';

export interface ButtonGroupMountOptions {
  readonly props?: NuiButtonGroupProps;
  readonly actions?: readonly string[];
  readonly disabled?: readonly string[];
}

const ACTIONS: readonly string[] = ['Copy', 'Cut', 'Paste'];

export class ButtonGroupDriver extends ComponentDriver {
  protected readonly block = 'nui-button-group';

  static mount({ props = {}, actions = ACTIONS, disabled = [] }: ButtonGroupMountOptions = {}) {
    return new ButtonGroupDriver(
      mount(ButtonGroupScene, { props: { props, actions, disabled }, attachTo: document.body }),
    );
  }

  get buttons(): DOMWrapper<HTMLButtonElement>[] {
    return this.wrapper.findAll<HTMLButtonElement>('.nui-button-group .nui-button');
  }

  get labels(): string[] {
    return this.buttons.map((button) => button.text());
  }

  get tabIndexes(): number[] {
    return this.buttons.map((button) => button.element.tabIndex);
  }

  get focusedLabel(): string | undefined {
    return this.buttons.find((button) => button.element === document.activeElement)?.text();
  }

  get actions(): string[] {
    return emittedStrings(this.wrapper, 'act');
  }

  button(label: string): DOMWrapper<HTMLButtonElement> {
    const found = this.buttons.find((button) => button.text() === label);

    if (!found) {
      throw new Error(`No button labelled ${label}`);
    }
    return found;
  }

  classesOf(label: string): string[] {
    return this.button(label).classes();
  }

  async click(label: string): Promise<void> {
    await this.button(label).trigger('click');
  }

  async focus(label: string): Promise<void> {
    this.button(label).element.focus();
    await nextTick();
  }

  async press(key: string): Promise<void> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });

    (document.activeElement ?? document.body).dispatchEvent(event);
    await nextTick();
  }

  async focusOutside(): Promise<void> {
    this.wrapper.find<HTMLButtonElement>('.outside').element.focus();
    await nextTick();
  }
}
