import type { DocsMap } from '../.vitepress/reference/reference.types';

const docs: DocsMap = {
  NuiContent: {
    props: {
      document: {
        ru: 'Документ редактора или его JSON. JSON проверяется по `schema` перед выводом.',
        en: 'Editor document or its JSON. JSON is checked against `schema` before rendering.',
      },
      schema: {
        ru: 'Схема, по которой читается JSON. По умолчанию — `contentSchema`.',
        en: 'Schema used to read the JSON. Defaults to `contentSchema`.',
      },
      size: { ru: 'Размер текста: `sm`, `md` или `lg`.', en: 'Text size: `sm`, `md` or `lg`.' },
      views: {
        ru: 'Свои компоненты для типов блоков; каждый получает свойство `node`. Сортировку и фильтры в таблицах добавляет `{ table: NuiContentTable }` из `@numior/kit/content/table`, подсветку кода — `{ code_block: NuiContentCode }` из `@numior/kit/content/code`. Просмотр картинок, файлы и окна встраиваний добавляет `contentMediaViews` из `@numior/kit/content/media`: без него встраивание выводится ссылкой.',
        en: 'Custom components for block types, each receiving the `node` prop. `{ table: NuiContentTable }` from `@numior/kit/content/table` adds sorting and filters, `{ code_block: NuiContentCode }` from `@numior/kit/content/code` highlights code. `contentMediaViews` from `@numior/kit/content/media` adds image previews, files and embed frames: without it an embed renders as a link.',
      },
      embeds: {
        ru: 'Какие встраивания показываются окном: тот же список, что у `NuiEditor`. Остальные выводятся ссылкой. Без свойства ссылкой выводятся все.',
        en: 'Embeds shown as a frame: the same list `NuiEditor` takes. The rest render as a link. Without the prop every embed is a link.',
      },
    },
    events: {
      invalid: {
        ru: 'Срабатывает, если JSON не прошёл проверку. Передаёт список ошибок с путями до блоков.',
        en: 'Fires when the JSON fails the check, with the list of errors and their block paths.',
      },
    },
  },
};

export default docs;
