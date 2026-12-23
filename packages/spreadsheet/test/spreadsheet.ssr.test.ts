// @vitest-environment node
import { renderToString } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vite-plus/test';
import { NuiSpreadsheet } from '../src';
import NuiSpreadsheetCellFormat from '../src/sheet/format/NuiSpreadsheetCellFormat.vue';
import {
  EN_LOCALE,
  cellLookAt,
  createCalculator,
  createWorkbook,
  createWorkbookDocument,
  textValue,
  type WorkbookDocumentListener,
} from '../src/core';

const book = createWorkbook();

book.addSheet('Sales').cells.set(0, 0, textValue('Item'));

describe('NuiSpreadsheet on the server', () => {
  it('renders the first screen of the sheet the same way twice', async () => {
    const first = await renderToString(NuiSpreadsheet, { props: { book, label: 'Sales book' } });
    const second = await renderToString(NuiSpreadsheet, { props: { book, label: 'Sales book' } });

    expect(first).toContain('class="nui-spreadsheet"');
    expect(first).toContain('Item');
    expect(first).toContain('>A<');
    expect(second).toBe(first);
  });

  it('renders the cell format panel with the look of the cell', async () => {
    const sheet = book.sheets[0];

    if (sheet === undefined) {
      throw new Error('No sheet');
    }

    const html = await renderToString(NuiSpreadsheetCellFormat, {
      props: {
        look: { ...cellLookAt(book, sheet, { row: 0, col: 0 }), bold: true },
        theme: book.decorations.theme,
        locale: EN_LOCALE,
        titleId: 'format-title',
      },
    });

    expect(html).toContain('id="format-title"');
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*aria-label="Bold"/u);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*aria-label="Italic"/u);
    expect(html).toContain('General');
  });

  it('draws where other people stand', async () => {
    const html = await renderToString(NuiSpreadsheet, {
      props: {
        book,
        label: 'Sales book',
        peers: [
          {
            clientId: 'client-1',
            colour: 1,
            user: { id: 'anna', name: 'Анна' },
            place: {
              sheet: book.sheet('Sales')?.key ?? '',
              selection: {
                active: { row: 1, col: 1 },
                ranges: [{ top: 1, left: 1, bottom: 1, right: 1 }],
              },
            },
          },
        ],
      },
    });

    expect(html).toContain('nui-table-peers__cell');
    expect(html).toContain('Анна');
  });

  it('does not listen to a shared book on the server', async () => {
    const subscribe = vi.fn<(listener: WorkbookDocumentListener) => () => void>();
    const session = createWorkbookDocument({ book, calculator: createCalculator(book) });

    const html = await renderToString(NuiSpreadsheet, {
      props: { book, label: 'Sales book', collaboration: { ...session, subscribe } },
    });

    expect(html).toContain('Item');
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('renders the file bar with the name of the file', async () => {
    const html = await renderToString(NuiSpreadsheet, {
      props: { book, label: 'Sales book', fileBar: true, fileName: 'Sales.xlsx' },
    });

    expect(html).toContain('nui-spreadsheet__file');
    expect(html).toContain('Sales.xlsx');
  });

  it('renders the limitations report of a read-only book and a hidden recalculation status', async () => {
    const html = await renderToString(NuiSpreadsheet, {
      props: {
        book,
        label: 'Sales book',
        report: {
          readOnly: true,
          staleFormulas: 0,
          items: [{ code: 'macros', severity: 'info', count: 1, sheets: [], names: [] }],
        },
      },
    });

    expect(html).toContain('The book is open read-only');
    expect(html).toContain('Macros');
    expect(html).toContain('nui-button--tone-warning');
    expect(html).toContain('class="nui-spreadsheet__status"');
    expect(html).not.toContain('nui-spreadsheet__status--shown');
  });
});
