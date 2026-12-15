import { PathToken } from './paths.types';

export type PathSegment = string | number;

const INDEX = /^(?:0|[1-9]\d*)$/;

const PLAIN_KEY = /^[^.[\]"'\\]+$/;

const QUOTED = /["\\]/g;

const ESCAPE = /\\(.)/g;

const SEGMENT = /\["((?:[^"\\]|\\.)*)"\]|\['((?:[^'\\]|\\.)*)'\]|\[([^\]]*)\]|([^.[]+)/g;

const BOUNDARY = /^[.[]$/;

const PARSED_LIMIT = 1000;

const parsed = new Map<string, readonly PathSegment[]>();

export const isIndexText = (text: string): boolean => INDEX.test(text);

const segmentOf = (match: RegExpMatchArray): PathSegment => {
  const quoted = match[1] ?? match[2];

  if (quoted !== undefined) {
    return quoted.replace(ESCAPE, '$1');
  }

  const text = match[3] ?? match[4] ?? '';

  return isIndexText(text) ? Number(text) : text;
};

export const segmentsOf = (path: string): readonly PathSegment[] => {
  const known = parsed.get(path);

  if (known) {
    return known;
  }
  if (parsed.size >= PARSED_LIMIT) {
    parsed.clear();
  }

  const segments = Array.from(path.matchAll(SEGMENT), segmentOf);

  parsed.set(path, segments);
  return segments;
};

const segmentText = (segment: PathSegment): string =>
  typeof segment === 'number' || (PLAIN_KEY.test(segment) && !isIndexText(segment))
    ? `.${segment}`
    : `["${segment.replace(QUOTED, String.raw`\$&`)}"]`;

export const childPath = (path: string, ...segments: readonly PathSegment[]): string => {
  const tail = segments.map(segmentText).join('');

  return path === '' && tail.startsWith('.') ? tail.slice(1) : `${path}${tail}`;
};

export const pathOf = (segments: readonly PathSegment[]): string => childPath('', ...segments);

export const parentPath = (path: string): string => pathOf(segmentsOf(path).slice(0, -1));

export const normalizePath = (path: string): string => pathOf(segmentsOf(path));

export const joinPath = (...paths: readonly string[]): string =>
  pathOf(paths.flatMap((path) => segmentsOf(path)));

export const isUnder = (path: string, prefix: string): boolean => {
  if (prefix === '' || path === prefix) {
    return true;
  }

  return path.startsWith(prefix) && BOUNDARY.test(path.charAt(prefix.length));
};

export const prefixesOf = (path: string): string[] => {
  const prefixes = [''];

  for (const segment of segmentsOf(path)) {
    prefixes.push(childPath(prefixes.at(-1) ?? '', segment));
  }
  return prefixes;
};

export const patternOf = (path: string): string =>
  pathOf(
    segmentsOf(path).map((segment) => (typeof segment === 'number' ? PathToken.Wildcard : segment)),
  );

const isRowSegment = (segment: PathSegment | undefined): boolean =>
  typeof segment === 'number' || (segment !== undefined && isIndexText(segment));

const segmentMatches = (segment: PathSegment | undefined, expected: PathSegment): boolean =>
  segment === expected || (expected === PathToken.Wildcard && isRowSegment(segment));

export const matchesPattern = (path: string, pattern: string): boolean => {
  const segments = segmentsOf(path);
  const expected = segmentsOf(pattern);

  return (
    segments.length === expected.length &&
    expected.every((segment, index) => segmentMatches(segments[index], segment))
  );
};
