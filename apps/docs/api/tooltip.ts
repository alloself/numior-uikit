import type { DocsMap } from '../.vitepress/reference/reference.types';

const docs: DocsMap = {
  NuiTooltip: {
    configurator: {
      scene: 'tooltip/Example',
      props: ['placement', 'offset', 'openDelay', 'closeDelay', 'disabled'],
    },
    props: {
      id: {
        ru: 'Идентификатор подсказки. По умолчанию создаётся автоматически.',
        en: 'Id of the tooltip. Generated automatically by default.',
      },
      placement: {
        ru: 'С какой стороны триггера появляется подсказка, например `top` или `bottom-start`.',
        en: 'Side of the trigger the tooltip appears on, such as `top` or `bottom-start`.',
      },
      offset: {
        ru: 'Отступ от триггера в пикселях. По умолчанию 6: стрелка касается триггера.',
        en: 'Distance from the trigger in pixels. Defaults to 6, so the arrow touches the trigger.',
      },
      openDelay: {
        ru: 'Через сколько миллисекунд после наведения появляется подсказка.',
        en: 'Delay in milliseconds before the tooltip shows on hover.',
      },
      closeDelay: {
        ru: 'Через сколько миллисекунд после ухода курсора подсказка скрывается.',
        en: 'Delay in milliseconds before the tooltip hides after the pointer leaves.',
      },
      disabled: {
        ru: 'Отключает подсказку: она не появляется ни при наведении, ни при фокусе.',
        en: 'Keeps the tooltip from showing on hover and on focus, and drops `aria-describedby` from the trigger.',
      },
      anchor: {
        ru: 'Элемент-триггер вместо слота `trigger`. Объект `{ within, selector, when }` подключает одну подсказку ко всем элементам по селектору внутри `within` или слота. Между соседними она переходит без задержки, а элементы, для которых `when` вернёт `false`, пропускает.',
        en: 'Trigger element in place of the `trigger` slot. An object `{ within, selector, when }` gives one tooltip to every match inside `within` or the slot. It moves between neighbors without a delay and passes over the targets `when` returns `false` for.',
      },
      shortcut: {
        ru: 'Сочетание клавиш после текста, например `mod+s`. Функция получает элемент-цель из `anchor` и возвращает его сочетание.',
        en: 'Key combination after the text, such as `mod+s`. A function receives the target element from `anchor` and returns its combination.',
      },
    },
    models: {
      'v-model:open': { ru: 'Показана ли подсказка.', en: 'Whether the tooltip is shown.' },
    },
    slots: {
      trigger: {
        ru: 'Элемент, к которому относится подсказка. Передайте ему `attrs` через `v-bind`.',
        en: 'Element the tooltip belongs to. Bind `attrs` to it with `v-bind`.',
      },
      default: {
        ru: 'Текст подсказки. Если в `anchor` задан селектор, получает `target` — элемент под курсором или в фокусе.',
        en: 'Tooltip text. When `anchor` has a selector, it receives `target`, the hovered or focused element.',
      },
    },
    keyboard: [
      {
        keys: 'Tab',
        description: {
          ru: 'Показывает подсказку без задержки, когда фокус попадает на триггер.',
          en: 'Shows the tooltip without a delay when the trigger receives focus.',
        },
      },
      { keys: 'Escape', description: { ru: 'Скрывает подсказку.', en: 'Hides the tooltip.' } },
    ],
  },
};

export default docs;
