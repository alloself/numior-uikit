import { describe, expect, it } from 'vite-plus/test';
import { NuiSelectionView } from '../src';
import { ComboboxDriver } from './drivers/combobox';
import { fieldTextsOf } from './support/field-texts';

describe('NuiCombobox', () => {
  it('filters options as the user types, points aria-activedescendant at the first match and selects with Enter', async () => {
    const combobox = ComboboxDriver.mount({ field: { label: 'Fruit' } });
    expect(combobox.input.attributes('aria-autocomplete')).toBe('list');
    expect(combobox.input.attributes('aria-controls')).toBe(combobox.listbox.attributes('id'));
    expect(combobox.listbox.attributes('popover')).toBe('manual');

    await combobox.type('lem');
    expect(combobox.expanded).toBe(true);
    expect(combobox.optionLabels).toEqual(['Lemon']);
    expect(combobox.activeLabel).toBe('Lemon');
    expect(combobox.searches).toEqual(['lem']);

    await combobox.press('Enter');
    expect(combobox.value).toBe('lemon');
    expect(combobox.text).toBe('Lemon');
    expect(combobox.expanded).toBe(false);
    expect(combobox.inputFocused).toBe(true);

    combobox.unmount();
  });

  it('opens the full list with ArrowDown, skips disabled options and closes on Escape and Tab', async () => {
    const combobox = ComboboxDriver.mount({ modelValue: 'apple' });
    expect(combobox.text).toBe('Apple');

    await combobox.press('ArrowDown');
    expect(combobox.expanded).toBe(true);
    expect(combobox.optionLabels).toEqual(['Apple', 'Banana', 'Blueberry', 'Lemon', 'Lime']);
    expect(combobox.activeLabel).toBe('Apple');

    await combobox.press('ArrowDown');
    await combobox.press('ArrowDown');
    expect(combobox.activeLabel).toBe('Lemon');

    await combobox.hoverOption('Lime');
    expect(combobox.activeLabel).toBe('Lime');
    expect(await combobox.press('Escape')).toBe(true);
    expect(combobox.expanded).toBe(false);
    expect(combobox.text).toBe('Apple');

    await combobox.press('ArrowUp');
    expect(combobox.activeLabel).toBe('Lime');

    await combobox.press('Tab');
    expect(combobox.expanded).toBe(false);

    combobox.unmount();
  });

  it('stops at the first and the last option when loop is off', async () => {
    const combobox = ComboboxDriver.mount({ props: { loop: false } });

    await combobox.press('ArrowDown');
    await combobox.press('ArrowUp');

    expect(combobox.activeLabel).toBe('Apple');

    await combobox.press('ArrowDown');
    await combobox.press('ArrowDown');
    await combobox.press('ArrowDown');
    await combobox.press('ArrowDown');

    expect(combobox.activeLabel).toBe('Lime');

    combobox.unmount();
  });

  it('matches what is typed by the letter rules of its own locale', async () => {
    const combobox = ComboboxDriver.mount({
      props: {
        locale: 'tr-TR',
        options: [
          { value: 'igdir', label: 'IĞDIR' },
          { value: 'izmir', label: 'İZMİR' },
        ],
      },
    });

    await combobox.type('ığ');

    expect(combobox.optionLabels).toEqual(['IĞDIR']);

    await combobox.type('iz');

    expect(combobox.optionLabels).toEqual(['İZMİR']);

    combobox.unmount();
  });

  it('finds an option typed without its accents or with «е» for «ё»', async () => {
    const combobox = ComboboxDriver.mount({
      props: {
        options: [
          { value: 'creme', label: 'Crème brûlée' },
          { value: 'tree', label: 'Ёлка' },
        ],
      },
    });

    await combobox.type('brul');

    expect(combobox.optionLabels).toEqual(['Crème brûlée']);

    await combobox.type('елк');

    expect(combobox.optionLabels).toEqual(['Ёлка']);

    combobox.unmount();
  });

  it('shows loading and empty states and clears the active option when nothing matches', async () => {
    const combobox = ComboboxDriver.mount();
    await combobox.receive({ loading: true });
    await combobox.clickField();
    expect(combobox.expanded).toBe(true);
    expect(combobox.inputFocused).toBe(true);

    await combobox.clickToggle();
    expect(combobox.expanded).toBe(false);

    await combobox.clickToggle();
    expect(combobox.expanded).toBe(true);
    expect(combobox.statusText).toBe('Loading');
    expect(combobox.listbox.attributes('aria-busy')).toBe('true');

    await combobox.receive({ loading: false });
    await combobox.type('zzz');
    expect(combobox.optionLabels).toEqual([]);
    expect(combobox.statusText).toBe('No matches');
    expect(combobox.activeLabel).toBeUndefined();

    combobox.unmount();
  });

  it('keeps chips in multiple mode, removes the last one with Backspace and submits hidden inputs', async () => {
    const combobox = ComboboxDriver.mount({
      modelValue: ['apple', 'lemon'],
      props: { multiple: true, name: 'fruits' },
    });

    expect(combobox.chips).toEqual(['Apple', 'Lemon']);
    expect(combobox.hasModifier('multiple')).toBe(true);

    await combobox.type('ba');
    await combobox.press('Enter');
    expect(combobox.value).toEqual(['apple', 'lemon', 'banana']);
    expect(combobox.expanded).toBe(true);
    expect(combobox.text).toBe('');

    await combobox.press('Backspace');
    expect(combobox.value).toEqual(['apple', 'lemon']);

    await combobox.removeChip('Apple');
    expect(combobox.value).toEqual(['lemon']);
    expect(combobox.hiddenValues).toEqual(['lemon']);

    await combobox.clickOption('Lime');
    expect(combobox.value).toEqual(['lemon', 'lime']);

    combobox.unmount();
  });

  it('commits custom text when allowed and otherwise restores the selected label on blur', async () => {
    const free = ComboboxDriver.mount({ custom: true });
    await free.type('Mango');
    await free.press('Enter');
    expect(free.value).toBe('Mango');
    expect(free.text).toBe('Mango');
    expect(free.expanded).toBe(false);

    free.unmount();
    const tags = ComboboxDriver.mount({ custom: true, props: { multiple: true } });
    await tags.type('Nuxt');
    await tags.press('Enter');
    expect(tags.value).toEqual(['Nuxt']);
    expect(tags.chips).toEqual(['Nuxt']);

    tags.unmount();
    const strict = ComboboxDriver.mount({ modelValue: 'apple', props: { clearable: true } });
    await strict.type('xyz');
    await strict.focusOutside();
    expect(strict.value).toBe('apple');
    expect(strict.text).toBe('Apple');
    expect(strict.expanded).toBe(false);

    await strict.clickClear();
    expect(strict.value).toBeNull();
    expect(strict.text).toBe('');

    strict.unmount();
  });

  it('counts a multiple selection instead of chips when selectionView is count', async () => {
    const combobox = ComboboxDriver.mount({
      modelValue: ['apple', 'lemon'],
      props: { multiple: true, selectionView: NuiSelectionView.Count },
    });

    expect(combobox.chips).toEqual([]);
    expect(combobox.summary).toBe('2 selected');

    await combobox.press('Backspace');
    expect(combobox.value).toEqual(['apple', 'lemon']);

    await combobox.clickOption('Apple');
    expect(combobox.summary).toBe('Lemon');

    await combobox.clickOption('Lemon');
    expect(combobox.summary).toBeUndefined();

    combobox.unmount();

    const russian = ComboboxDriver.mount({
      modelValue: ['apple', 'lemon', 'lime'],
      props: { multiple: true, selectionView: NuiSelectionView.Count },
      config: { locale: 'ru-RU' },
    });

    expect(russian.summary).toBe('Выбрано: 3');

    await russian.receive({ countLabel: (count) => `${count} фрукта` });
    expect(russian.summary).toBe('3 фрукта');

    russian.unmount();
  });

  it('speaks the configured language for its buttons, chips and list states', async () => {
    const combobox = ComboboxDriver.mount({
      props: { multiple: true, clearable: true },
      modelValue: ['apple'],
      config: { locale: 'ru-RU' },
    });

    expect(combobox.toggleLabel).toBe('Показать варианты');
    expect(combobox.toggleIcon).toBe(true);
    expect(combobox.clearLabel).toBe('Очистить');
    expect(combobox.chipRemoveLabels).toEqual(['Убрать Apple']);
    expect(combobox.chipRemoveTabStops).toEqual(['-1']);

    await combobox.receive({ loading: true });
    expect(combobox.statusText).toBe('Загрузка');

    await combobox.receive({ loading: false, options: [] });
    expect(combobox.statusText).toBe('Ничего не найдено');

    await combobox.receive({ emptyLabel: 'Введите город' });
    expect(combobox.statusText).toBe('Введите город');

    combobox.unmount();
  });

  it('keeps Enter inside an open list, settles typed text before a submit and ignores IME', async () => {
    const combobox = ComboboxDriver.mount({ modelValue: 'banana' });

    await combobox.type('zzz');
    expect(combobox.expanded).toBe(true);
    expect(await combobox.press('Enter')).toBe(true);
    expect(combobox.expanded).toBe(false);
    expect(combobox.text).toBe('zzz');
    expect(await combobox.press('Enter')).toBe(false);
    expect(combobox.text).toBe('Banana');
    expect(combobox.value).toBe('banana');

    await combobox.type('ap');
    expect(await combobox.press('Enter', { isComposing: true })).toBe(false);
    expect(combobox.expanded).toBe(true);
    expect(combobox.value).toBe('banana');
    expect(await combobox.press('Enter')).toBe(true);
    expect(combobox.value).toBe('apple');

    combobox.unmount();
  });

  it('renders its own label, description and error and links them to the control', () => {
    const control = ComboboxDriver.mount({
      props: { label: 'Имя', description: 'Подсказка', error: 'Ошибка' },
    });

    expect(fieldTextsOf(control.wrapper)).toEqual({
      label: 'Имя',
      description: 'Подсказка',
      error: 'Ошибка',
      linked: true,
      group: false,
    });
  });

  it('keeps a readonly combobox closed with its text readable', async () => {
    const combobox = ComboboxDriver.mount({ modelValue: 'apple', props: { readonly: true } });
    expect(combobox.hasModifier('readonly')).toBe(true);
    expect(combobox.input.attributes('readonly')).toBe('');
    expect(combobox.input.attributes('disabled')).toBeUndefined();

    await combobox.press('ArrowDown');
    await combobox.clickField();
    expect(combobox.expanded).toBe(false);
    expect(combobox.text).toBe('Apple');

    combobox.unmount();
  });
});
