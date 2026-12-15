import { mount, type VueWrapper } from '@vue/test-utils';
import type { FormContext } from '../../src';
import TagsForm from '../fixtures/TagsForm.vue';
import type { Tagged } from '../fixtures/scenes.types';

export class TagsDriver {
  static mount(tags: readonly string[]): TagsDriver {
    const wrapper = mount(TagsForm, { props: { tags } });

    return new TagsDriver(wrapper, wrapper.vm.form);
  }

  private constructor(
    private readonly wrapper: VueWrapper,
    private readonly form: FormContext<Tagged>,
  ) {}

  get shown(): string[] {
    return this.wrapper.findAll('input').map((input) => input.element.value);
  }

  get tags(): readonly string[] {
    return this.form.values.tags;
  }

  get errors(): Readonly<Record<string, string>> {
    return this.form.errors.value;
  }

  async type(index: number, text: string): Promise<void> {
    await this.wrapper.findAll('input')[index]?.setValue(text);
  }

  async submit(): Promise<void> {
    await this.form.submit();
  }
}
