import type { DocsMap } from '../.vitepress/reference/reference.types';

const docs: DocsMap = {
  NuiButtonGroup: {
    props: {
      orientation: {
        ru: 'Располагает кнопки в ряд или столбцом. В столбце работают стрелки вверх и вниз.',
        en: 'Lays out the buttons in a row or a column. A column uses the up and down arrows.',
      },
      label: {
        ru: 'Подпись группы для экранных дикторов.',
        en: 'Label of the group for screen readers.',
      },
    },
    slots: {
      default: {
        ru: 'Кнопки `NuiButton` любого вида. Группа склеивает их и водит по ним фокус стрелками.',
        en: '`NuiButton` children of any variant. The group joins them and moves the focus over them with the arrows.',
      },
    },
    keyboard: [
      {
        keys: 'ArrowRight',
        description: {
          ru: 'Переходит к следующей кнопке. В столбце — стрелка вниз.',
          en: 'Moves to the next button. In a column, use ArrowDown.',
        },
      },
      {
        keys: 'ArrowLeft',
        description: {
          ru: 'Переходит к предыдущей кнопке. В столбце — стрелка вверх.',
          en: 'Moves to the previous button. In a column, use ArrowUp.',
        },
      },
      {
        keys: 'Home',
        description: { ru: 'Переходит к первой кнопке.', en: 'Moves to the first button.' },
      },
      {
        keys: 'End',
        description: { ru: 'Переходит к последней кнопке.', en: 'Moves to the last button.' },
      },
    ],
  },
};

export default docs;
