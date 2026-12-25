import { describe, expect, it } from 'vite-plus/test';
import { readZip, writeZip, type Bytes, type ZipArchive, type ZipWriteEntry } from '../src/xlsx';
import { openFile, partOf } from './drivers/xlsx-file';
import { SALES_SHEET, sheetWith, xlsxPackage } from './xlsx-package';

const SHEET = 'xl/worksheets/sheet1.xml';

const TRANSITIONAL =
  /http:\/\/schemas\.openxmlformats\.org\/(spreadsheetml|officeDocument|drawingml)\/2006\//gu;

const PLAIN = {
  'xl/worksheets/_rels/sheet1.xml.rels': undefined,
  'xl/tables/table1.xml': undefined,
};

const SCHEMA_NAME = 'xmlns="http://purl.oclc.org/ooxml/spreadsheetml/main"';

const archiveOf = (bytes: Bytes): ZipArchive => {
  const zip = readZip(bytes);

  if (!zip.ok) {
    throw new Error('not a zip');
  }
  return zip.archive;
};

const strictPackage = async (
  changes: Readonly<Record<string, string | undefined>> = {},
): Promise<Bytes> => {
  const archive = archiveOf(await xlsxPackage());
  const parts: Record<string, string | undefined> = {};

  for (const name of archive.names) {
    parts[name] = await archive.text(name);
  }

  Object.assign(parts, changes);

  for (const [name, text] of Object.entries(parts)) {
    parts[name] = text
      ?.replace(TRANSITIONAL, 'http://purl.oclc.org/ooxml/$1/')
      .replace('officeDocument/extended-properties', 'officeDocument/extendedProperties')
      .replace('relationships/extended-properties', 'relationships/extendedProperties');
  }

  return xlsxPackage(parts);
};

const strictPartsOf = async (bytes: Bytes): Promise<readonly string[]> => {
  const archive = archiveOf(bytes);
  const found: string[] = [];

  for (const name of archive.names) {
    if (!(await archive.text(name)).includes('purl.oclc.org')) {
      continue;
    }

    found.push(name);
  }

  return found;
};

describe('a book in the strict format', () => {
  it('opens for edits and says that the file changes its format', async () => {
    const file = await openFile(await strictPackage());

    file.type('B2', '5');
    file.recalculate();

    expect(file.kind).toBe('editable');
    expect(file.report.items.map((item) => item.code)).toContain('strict-format');
    expect(file.shown('C2')).toBe('125.0%');
  });

  it('is saved as a regular XLSX with everything the file held', async () => {
    const file = await openFile(await strictPackage());
    const regular = await openFile(await xlsxPackage());

    file.type('B2', '5');
    regular.type('B2', '5');

    expect(await file.losses()).toEqual([]);

    const bytes = await file.save();

    expect(await strictPartsOf(bytes)).toEqual([]);
    expect(archiveOf(bytes).names).toEqual(archiveOf(await regular.save()).names);

    expect(await partOf(bytes, SHEET)).toBe(await partOf(await regular.save(), SHEET));

    expect(await partOf(bytes, '_rels/.rels')).toContain(
      'officeDocument/2006/relationships/extended-properties',
    );
  });

  it('reads dates and times written as text', async () => {
    const file = await openFile(
      await strictPackage({
        ...PLAIN,
        [SHEET]: sheetWith(
          `<row r="1">${['2025-01-01', '2025-01-01T12:00:00', '10:15:30', '1900-01-15', 'soon']
            .map((text) => `<c t="d"><v>${text}</v></c>`)
            .join('')}</row>`,
        ),
      }),
    );

    expect(['A1', 'B1', 'C1', 'D1', 'E1'].map((cell) => file.value(cell))).toEqual([
      45_658,
      45_658.5,
      (10 * 3600 + 15 * 60 + 30) / 86_400,
      15,
      'soon',
    ]);
  });

  it('keeps the preview of the file under its package name', async () => {
    const preview = 'relationships/metadata/thumbnail';
    const root = await partOf(await strictPackage(), '_rels/.rels');

    const file = await openFile(
      await strictPackage({
        '_rels/.rels': root.replace(
          '</Relationships>',
          `<Relationship Id="rId9" Type="http://purl.oclc.org/ooxml/officeDocument/${preview}" Target="docProps/thumbnail.jpeg"/></Relationships>`,
        ),
        'docProps/thumbnail.jpeg': 'picture',
      }),
    );

    const saved = await file.save();

    expect(await partOf(saved, '_rels/.rels')).toContain(
      `http://schemas.openxmlformats.org/package/2006/${preview}`,
    );

    expect(await partOf(saved, 'docProps/thumbnail.jpeg')).toBe('picture');
  });

  it('opens when a part beside the sheets is not in UTF-8', async () => {
    const name = 'customXml/item1.xml';
    const data = new Uint8Array([0xff, 0xfe, 0x3c, 0x00, 0x61, 0x00, 0x2f, 0x00, 0x3e, 0x00]);
    const archive = archiveOf(await strictPackage());

    const entries = archive.names.reduce<ZipWriteEntry[]>(
      (kept, part) => {
        const copy = archive.raw(part);

        if (copy !== undefined) {
          kept.push({ name: part, copy });
        }

        return kept;
      },
      [{ name, data }],
    );

    const file = await openFile(await writeZip(entries));

    expect(file.input('B2')).toBe('3');
  });

  it('keeps a text that only looks like a name of the format', async () => {
    const file = await openFile(
      await strictPackage({
        [SHEET]: SALES_SHEET.replace(
          '<t xml:space="preserve"> inline </t>',
          `<t>a ${SCHEMA_NAME}</t>`,
        ),
      }),
    );

    expect(file.input('F3')).toBe(`a ${SCHEMA_NAME}`);
  });
});
