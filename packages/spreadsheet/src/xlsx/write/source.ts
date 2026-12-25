import {
  attributeOf,
  readPart,
  readRelationships,
  relationshipsOf,
  type Relationship,
} from '../read/ooxml';
import { concatBytes } from '../zip/streams';
import type { Bytes, ZipArchive } from '../zip/zip.types';
import { OoxmlElement } from '../ooxml.types';
import { PathSegment } from './write.types';

export interface ContentTypes {
  readonly defaults: ReadonlyMap<string, string>;
  readonly overrides: ReadonlyMap<string, string>;
}

export interface SheetExtras {
  readonly root: string;
  readonly prefix: string;
  readonly before: string;
  readonly after: string;
}

interface SheetHead {
  readonly root: string;
  readonly prefix: string;
  readonly before: string;
  readonly closed: boolean;
}

const CONTENT_TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types';

const NAME = '(?:[\\w.-]+:)?';

const decoder = new TextDecoder();

const elementPattern = (local: string): RegExp =>
  new RegExp(`<(${NAME})${local}(?=[\\s/>])[^>]*?(?:/>|>[\\s\\S]*?</\\1${local}>)`, 'u');

const MAIN_DECLARATION =
  /xmlns:([\w.-]+)\s*=\s*["']http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main["']/u;

const unprefixed = (text: string, slice: string): string => {
  const prefix = MAIN_DECLARATION.exec(text)?.[1];

  return prefix === undefined
    ? slice
    : slice.replaceAll(new RegExp(`<(/?)${prefix}:`, 'gu'), '<$1');
};

export const elementSlice = (text: string, local: string): string | undefined => {
  const slice = elementPattern(local).exec(text)?.[0];

  return slice === undefined ? undefined : unprefixed(text, slice);
};

const ROOT_TAG = /<(?![?!])[^>]*>/u;

const TAG_NAME = /[^<\s/>]+/u;

const MARKUP =
  /<!--[\s\S]*?-->|<[?!][^>]*>|<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/gu;

const PREFIXED = /[<\s]([\w.-]+):[\w.-]+/gu;

const DECLARED = /\sxmlns:([\w.-]+)\s*=\s*(?:"[^"]*"|'[^']*')/gu;

const EXTENSION_LIST = /^(?:[\w.-]+:)?extLst$/u;

const VIEW_EXTENSION = /<(?:[\w.-]+:)?(?:slicerList|timelineRefs)[\s>]/u;

const EXTENSION = new RegExp(`<(${NAME})ext(?=[\\s>])[^>]*>[\\s\\S]*?</\\1ext>`, 'gu');

const ANCHOR = new RegExp(
  `<(${NAME}(?:twoCell|oneCell|absolute)Anchor)(?=[\\s>])[^>]*>[\\s\\S]*?</\\1>`,
  'gu',
);

const VIEW_SHAPE = /\/drawing\/20\d\d\/(?:time)?slicer["']/u;

export const holdsViewShapes = (text: string): boolean => VIEW_SHAPE.test(text);

export const withoutViewShapes = (text: string): string =>
  text.replace(ANCHOR, (anchor) => (holdsViewShapes(anchor) ? '' : anchor));

export const withoutViews = (text: string): string =>
  text.replace(EXTENSION, (extension) => (VIEW_EXTENSION.test(extension) ? '' : extension));

const rootExtensions = (text: string): string | undefined => {
  let depth = 0;
  let start = -1;

  for (const { 0: tag, 1: closing, 2: name, 4: empty, index } of text.matchAll(MARKUP)) {
    if (name === undefined || empty !== '') {
      continue;
    }
    if (closing === '') {
      start = depth === 1 && EXTENSION_LIST.test(name) ? index : start;
      depth += 1;
      continue;
    }

    depth -= 1;

    if (depth === 1 && EXTENSION_LIST.test(name)) {
      return text.slice(start, index + tag.length);
    }
  }

  return undefined;
};

export const bookExtensions = (text: string): string | undefined => {
  const slice = rootExtensions(text);

  if (slice === undefined) {
    return undefined;
  }

  const extensions = unprefixed(text, slice);
  const end = extensions.indexOf('>');
  const own = new Set(Array.from(extensions.slice(0, end).matchAll(DECLARED), ([, name]) => name));
  const used = new Set(Array.from(extensions.matchAll(PREFIXED), ([, name]) => name));
  const root = ROOT_TAG.exec(text)?.[0] ?? '';

  const missing = Array.from(root.matchAll(DECLARED)).reduce(
    (found, [declaration, name]) =>
      used.has(name) && !own.has(name) ? found + declaration : found,
    '',
  );

  return `${extensions.slice(0, end)}${missing}${extensions.slice(end)}`;
};

const withoutElement = (text: string, local: string): string =>
  text.replace(elementPattern(local), '');

export const cleanHead = (text: string): string =>
  withoutElement(withoutElement(text, 'dimension'), 'cols');

export const cleanTail = (text: string): string =>
  withoutElement(withoutElement(text, 'tableParts'), 'mergeCells');

const withOpenRoot = (text: string): string => {
  const root = ROOT_TAG.exec(text);

  if (root?.[0].endsWith('/>') !== true) {
    return text;
  }

  const end = root.index + root[0].length;
  const name = TAG_NAME.exec(root[0])?.[0] ?? '';

  return `${text.slice(0, end - 2)}></${name}>${text.slice(end)}`;
};

export const splicePart = (part: string, content: string): string => {
  const text = withOpenRoot(part);
  const root = ROOT_TAG.exec(text);
  const close = text.lastIndexOf('</');

  return root === null || close < root.index
    ? text
    : text.slice(0, root.index + root[0].length) + content + text.slice(close);
};

export const appendToPart = (part: string, content: string): string => {
  const text = withOpenRoot(part);
  const close = text.lastIndexOf('</');

  return close < 0 ? text : text.slice(0, close) + content + text.slice(close);
};

export const partText = async (archive: ZipArchive, part: string): Promise<string> =>
  decoder.decode(await archive.bytes(part));

export const readContentTypes = async (archive: ZipArchive): Promise<ContentTypes> => {
  const defaults = new Map<string, string>();
  const overrides = new Map<string, string>();

  if (!archive.has('[Content_Types].xml')) {
    return { defaults, overrides };
  }

  await readPart(archive, '[Content_Types].xml', {
    open: (element, attributes) => {
      const type = attributeOf(attributes, 'ContentType') ?? '';

      if (element.uri !== CONTENT_TYPES) {
        return;
      }
      if (element.local === OoxmlElement.Default) {
        defaults.set((attributeOf(attributes, 'Extension') ?? '').toLowerCase(), type);
      } else if (element.local === OoxmlElement.Override) {
        overrides.set((attributeOf(attributes, 'PartName') ?? '').replace(/^\//u, ''), type);
      }
    },
  });

  return { defaults, overrides };
};

const headOf = (text: string): SheetHead | undefined => {
  const root = new RegExp(`<(${NAME})worksheet(?=[\\s/>])[^>]*>`, 'u').exec(text);
  const data = new RegExp(`<(${NAME})sheetData(?=[\\s/>])[^>]*?(/?)>`, 'u').exec(text);

  return root === null || data === null
    ? undefined
    : {
        root: root[0],
        prefix: root[1] ?? '',
        before: text.slice(root.index + root[0].length, data.index),
        closed: data[2] === PathSegment.Separator,
      };
};

const matchesAt = (bytes: Uint8Array, pattern: Uint8Array, at: number): boolean => {
  for (let index = 0; index < pattern.length; index += 1) {
    if (bytes[at + index] !== pattern[index]) {
      return false;
    }
  }
  return true;
};

const lastIndexOfBytes = (bytes: Uint8Array, pattern: Uint8Array): number => {
  for (let at = bytes.length - pattern.length; at >= 0; at -= 1) {
    if (matchesAt(bytes, pattern, at)) {
      return at;
    }
  }
  return -1;
};

const tailOf = (bytes: Uint8Array, head: SheetHead): string | undefined => {
  const close = new TextEncoder().encode(`</${head.prefix}sheetData>`);
  const at = lastIndexOfBytes(bytes, close);

  if (at < 0) {
    return undefined;
  }

  const text = decoder.decode(bytes.subarray(at + close.length));

  return text.slice(0, Math.max(text.lastIndexOf(`</${head.prefix}worksheet>`), 0));
};

const closedTailOf = (text: string, head: SheetHead): string | undefined => {
  const rest = text.split(new RegExp(`<${head.prefix}sheetData[^>]*/>`, 'u'))[1];

  return rest?.slice(0, Math.max(rest.lastIndexOf(`</${head.prefix}worksheet>`), 0));
};

const chunksOf = async (stream: ReadableStream<Bytes>): Promise<Bytes[]> => {
  const chunks: Bytes[] = [];
  const reader = stream.getReader();

  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    chunks.push(next.value);
  }
  return chunks;
};

const joined = (chunks: readonly Bytes[], from: number, to: number): Bytes =>
  concatBytes(chunks.slice(from, to));

export const readSheetExtras = async (
  archive: ZipArchive,
  part: string,
): Promise<SheetExtras | undefined> => {
  const chunks = await chunksOf(archive.stream(part));
  let count = 1;
  let head = headOf(decoder.decode(joined(chunks, 0, count)));

  while (head === undefined && count < chunks.length) {
    count = Math.min(count * 2, chunks.length);
    head = headOf(decoder.decode(joined(chunks, 0, count)));
  }
  if (head === undefined) {
    return undefined;
  }

  let from = chunks.length - 1;

  let after = head.closed
    ? closedTailOf(decoder.decode(joined(chunks, 0, chunks.length)), head)
    : tailOf(joined(chunks, from, chunks.length), head);

  while (after === undefined && !head.closed && from > 0) {
    from = Math.max(from - (chunks.length - from), 0);
    after = tailOf(joined(chunks, from, chunks.length), head);
  }
  return after === undefined
    ? undefined
    : {
        root: head.root,
        prefix: head.prefix,
        before: cleanHead(head.before),
        after: cleanTail(after),
      };
};

export const reachableParts = async (
  archive: ZipArchive,
  roots: readonly Relationship[],
  skip: ReadonlySet<string>,
): Promise<Set<string>> => {
  const found = new Set<string>();

  const queue = roots.reduce<string[]>((targets, relationship) => {
    if (!relationship.external) {
      targets.push(relationship.target);
    }
    return targets;
  }, []);

  for (let part = queue.pop(); part !== undefined; part = queue.pop()) {
    if (found.has(part) || skip.has(part) || !archive.has(part)) {
      continue;
    }

    found.add(part);

    const rels = relationshipsOf(part);

    if (!archive.has(rels)) {
      continue;
    }

    found.add(rels);

    (await readRelationships(archive, part)).forEach((relationship) => {
      if (relationship.external) {
        return;
      }

      queue.push(relationship.target);
    });
  }
  return found;
};
