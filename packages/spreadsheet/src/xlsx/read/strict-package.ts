import { nativeZipCodec } from '../zip/codec';
import { packEntry, writeZip } from '../zip/write-zip';
import type { Bytes, ZipArchive, ZipOptions, ZipWriteEntry } from '../zip/zip.types';

const XML_PART = /\.(?:xml|rels)$/iu;

const STRICT_NAME =
  /(\s(?:xmlns(?::[\w.-]+)?|Type|uri)\s*=\s*["'])http:\/\/purl\.oclc\.org\/ooxml\/(\w+)\/([\w/]+)/gu;

const OPEN_TAG = /^<[^\s<>/!?][^\s<>/]*(?:\s+[^\s=<>]+\s*=\s*(?:"[^"]*"|'[^']*'))*$/u;

const PROPERTIES = /(extended|custom)Properties$/u;

const PACKAGE_LEVEL = 'relationships/metadata/';

const nameOf = (area: string, name: string): string =>
  name.startsWith(PACKAGE_LEVEL)
    ? `http://schemas.openxmlformats.org/package/2006/${name}`
    : `http://schemas.openxmlformats.org/${area}/2006/${name.replace(PROPERTIES, '$1-properties')}`;

const insideTag = (text: string, at: number): boolean =>
  OPEN_TAG.test(text.slice(Math.max(0, text.lastIndexOf('<', at)), at));

const transitional = (text: string): string =>
  text.replace(STRICT_NAME, (match, start: string, area: string, name: string, at: number) =>
    insideTag(text, at) ? start + nameOf(area, name) : match,
  );

const renaming = (): TransformStream<string, string> => {
  let rest = '';

  return new TransformStream<string, string>({
    transform: (chunk, controller) => {
      const text = rest + chunk;
      const end = Math.max(0, text.lastIndexOf('<'));

      rest = text.slice(end);
      controller.enqueue(transitional(text.slice(0, end)));
    },
    flush: (controller) => {
      controller.enqueue(transitional(rest));
    },
  });
};

const transitionalEntry = async (
  archive: ZipArchive,
  name: string,
  { codec = nativeZipCodec, signal }: ZipOptions,
): Promise<ZipWriteEntry | undefined> => {
  const copy = archive.raw(name);

  if (copy === undefined || !XML_PART.test(name)) {
    return copy === undefined ? undefined : { name, copy };
  }
  try {
    const data = archive
      .stream(name)
      .pipeThrough(new TextDecoderStream('utf-8', { fatal: true, ignoreBOM: true }))
      .pipeThrough(renaming())
      .pipeThrough(new TextEncoderStream());

    return { name, copy: await packEntry({ name, data }, codec) };
  } catch {
    signal?.throwIfAborted();
    return { name, copy };
  }
};

export const transitionalPackage = async (
  archive: ZipArchive,
  options: ZipOptions,
): Promise<Bytes> => {
  const entries: ZipWriteEntry[] = [];

  for (const name of archive.names) {
    options.signal?.throwIfAborted();

    const entry = await transitionalEntry(archive, name, options);

    if (entry === undefined) {
      continue;
    }

    entries.push(entry);
  }

  return writeZip(entries, options);
};
