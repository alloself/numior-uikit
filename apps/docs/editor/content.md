# Вывод документа

Готовый документ выводится без редактора, теми же стилями.

<Example name="content/Basic" />

На сервере `NuiContent` отдаёт готовый HTML, и страница показывает документ ещё до загрузки
скриптов.

## Установка

```ts
import { NuiContent } from '@numior/kit/content';
import { fromHTML } from '@numior/kit/editor-core';
```

`NuiContent` принимает сам документ или его JSON в том виде, в каком его хранит редактор с
`format="json"`. Перед выводом JSON проверяется по схеме, а ошибки приходят в событии `invalid`.

## Таблицы, код и медиа

Передайте в `views` компоненты для таблиц, блоков кода и медиа.

<Example name="content/Views" />

Виды лежат в отдельных точках входа. Импортируйте только нужные, и код остальных на страницу не
попадёт:

- `NuiContentTable` из `@numior/kit/content/table` выводит таблицу так же, как в редакторе, с
  сортировкой и фильтрами автора.
- `NuiContentCode` из `@numior/kit/content/code` подсвечивает код с учётом языка.
- `contentMediaViews` из `@numior/kit/content/media` открывает картинку на весь экран по клику,
  выводит карточки файлов и окна с видео.

Таблицу рисует [`NuiTable`](/components/table/).

Видео выводится окном, если его сервис перечислен в `embeds`, как и в редакторе. Без вида
встраивания оно остаётся ссылкой.

## Из HTML в документ

Прочитайте старые описания в HTML через `fromHTML`:

```ts
import { contentSchema } from '@numior/kit/content';
import { fromHTML, toJSON } from '@numior/kit/editor-core';

const doc = fromHTML(
  contentSchema,
  '<h2>Кресло «Осло»</h2><p>Мягкое кресло на дубовом каркасе.</p>',
);

const json = toJSON(doc);
```

Теги, которых нет в схеме, снимаются, а их текст остаётся. Скрипты, обработчики событий и ссылки
`javascript:` в документ не попадают.

Передайте `doc` в `NuiContent`. JSON сохраните в базе или отдайте редактору с `format="json"`.

`renderContent(doc)` собирает из документа строку HTML, например для письма или RSS. Это тот же
серверный рендер `NuiContent`, поэтому функция асинхронная, а иконки приходят в HTML готовым
`<svg>`. Свои иконки передайте в `icons`: ключ — имя иконки, значение — компонент.

```ts
import { renderContent } from '@numior/kit/content';

const html = await renderContent(doc, { size: 'lg' });
```

Странице с этим HTML нужны стили контента и `@numior/kit/styles/icon.css`.

## API

<ApiReference name="NuiContent" />
