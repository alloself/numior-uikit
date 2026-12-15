import { get } from 'lodash-es';
import {
  childPath,
  isIndexText,
  parentPath,
  pathOf,
  segmentsOf,
  type PathSegment,
} from '../paths/paths';
import { isObject, isPlainRecord } from './kinds';
import { PathToken } from '../paths/paths.types';

type Branch = readonly [segment: PathSegment, value: unknown];

type Place = readonly [path: string, value: unknown];

export const getAt = (source: unknown, path: string): unknown => {
  if (path === '') {
    return source;
  }
  const found: unknown = get(source, segmentsOf(path));

  return found;
};

const stepInto = (parent: object, segment: PathSegment, next: PathSegment): object | undefined => {
  const current: unknown = Reflect.get(parent, segment);

  if (isObject(current)) {
    return current;
  }
  if (Array.isArray(parent)) {
    return undefined;
  }

  const created = typeof next === 'number' ? [] : {};

  Reflect.set(parent, segment, created);
  return Reflect.get(parent, segment);
};

const isMissingRow = (parent: object, segment: PathSegment): boolean =>
  Array.isArray(parent) && (typeof segment !== 'number' || segment >= parent.length);

export const setAt = (target: object, path: string, value: unknown): void => {
  const segments = segmentsOf(path);
  const last = segments.at(-1);

  if (last === undefined) {
    return;
  }

  let parent = target;

  for (const [index, segment] of segments.slice(0, -1).entries()) {
    const child = stepInto(parent, segment, segments[index + 1] ?? last);

    if (child === undefined) {
      return;
    }
    parent = child;
  }
  if (isMissingRow(parent, last)) {
    return;
  }
  Reflect.set(parent, last, value);
};

const locateSegment = (parent: unknown, segment: PathSegment): PathSegment => {
  if (Array.isArray(parent)) {
    return typeof segment === 'string' && isIndexText(segment) ? Number(segment) : segment;
  }
  return isObject(parent) ? String(segment) : segment;
};

export const locatePath = (source: unknown, path: string): string => {
  const located: PathSegment[] = [];
  let parent = source;

  for (const segment of segmentsOf(path)) {
    const found = locateSegment(parent, segment);

    located.push(found);
    parent = isObject(parent) ? Reflect.get(parent, found) : undefined;
  }
  return pathOf(located);
};

export const mergeInto = (target: object, source: object): void => {
  for (const [key, value] of Object.entries(source)) {
    const current: unknown = Reflect.get(target, key);

    if (isPlainRecord(current) && isPlainRecord(value)) {
      mergeInto(current, value);
    } else {
      Reflect.set(target, key, value);
    }
  }
};

export const replaceContents = (target: object, source: object): void => {
  for (const key of Object.keys(target)) {
    if (Object.hasOwn(source, key)) {
      continue;
    }

    Reflect.deleteProperty(target, key);
  }
  for (const [key, value] of Object.entries(source)) {
    Reflect.set(target, key, value);
  }
};

export const deleteAt = (target: object, path: string): void => {
  const segments = segmentsOf(path);
  const last = segments.at(-1);
  const parent = getAt(target, parentPath(path));

  if (last === undefined || !isObject(parent)) {
    return;
  }
  if (!Array.isArray(parent)) {
    Reflect.deleteProperty(parent, last);
    return;
  }
  if (isMissingRow(parent, last)) {
    return;
  }

  Reflect.set(parent, last, undefined);
};

const childrenOf = (value: unknown, segment: PathSegment): Branch[] => {
  if (segment === PathToken.Wildcard) {
    return Array.isArray(value)
      ? value.map((child: unknown, index) => [index, child] as const)
      : [];
  }
  return isObject(value) && Object.hasOwn(value, segment)
    ? [[segment, Reflect.get(value, segment)]]
    : [];
};

export const expandPattern = (source: unknown, pattern: string): string[] =>
  segmentsOf(pattern)
    .reduce<Place[]>(
      (frontier, segment) =>
        frontier.flatMap(([path, value]) =>
          childrenOf(value, segment).map(([key, child]) => [childPath(path, key), child] as const),
        ),
      [['', source]],
    )
    .map(([path]) => path);
