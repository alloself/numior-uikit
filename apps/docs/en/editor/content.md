# Rendering a document

A finished document renders without the editor, with the same styles.

<Example name="content/Basic" />

On the server NuiContent renders finished HTML, so the text is on the page before any script runs.

## Installation

```ts
import { NuiContent } from '@numior/kit/content';
import { fromHTML } from '@numior/kit/editor-core';
```

NuiContent takes the document or its JSON, the way the editor with `format="json"` stores it. It
checks the JSON against the schema first and reports the errors in the `invalid` event.

## Tables, code and media

Pass components for the blocks that need them in `views`:

<Example name="content/Views" />

Each view lives in an entry of its own, so a page loads only the ones it imports:

- `NuiContentTable` from `@numior/kit/content/table` shows a table as the editor does, with the sort
  and filters its author set.
- `NuiContentCode` from `@numior/kit/content/code` highlights code in its language.
- `contentMediaViews` from `@numior/kit/content/media` opens an image full size on click and shows
  file cards and video frames.

The table view draws with [NuiTable](/en/components/table/).

A video shows as a frame only when its service is in `embeds`, the same list the editor takes.
Without the media views, it renders as a link.

## From HTML to a document

Turn descriptions stored as HTML into a document with `fromHTML`:

```ts
import { contentSchema } from '@numior/kit/content';
import { fromHTML, toJSON } from '@numior/kit/editor-core';

const doc = fromHTML(
  contentSchema,
  '<h2>Oslo armchair</h2><p>A soft armchair on an oak frame.</p>',
);

const json = toJSON(doc);
```

The schema decides what gets into the document: markup it does not describe is dropped, and its text
stays. Scripts, event handlers and `javascript:` links never get in.

Pass `doc` to NuiContent. Store the JSON in your database or give it to the editor with
`format="json"`.

`renderContent(doc)` does the reverse and returns the HTML string of a document for a page built
without Vue. It is the same server render as `NuiContent`, so the function is async and icons
arrive in the HTML as ready `<svg>`. Pass your own icons in `icons`, keyed by icon name.

```ts
import { renderContent } from '@numior/kit/content';

const html = await renderContent(doc, { size: 'lg' });
```

That page needs the content styles and `@numior/kit/styles/icon.css` too.

## API

<ApiReference name="NuiContent" />
