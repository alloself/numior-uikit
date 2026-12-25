import { isAttrValue } from '@numior/editor-core';
import type { CollabAlternative } from '../client/client.types';

type Fields = Readonly<Record<string, unknown>>;

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null;

const isVersion = (value: unknown): boolean =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isMoment = (value: unknown): boolean =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

const isAuthor = (value: unknown): boolean =>
  value === undefined ||
  (isFields(value) && typeof value['id'] === 'string' && typeof value['name'] === 'string');

export const alternativeId = ({
  clientId,
  version,
  nodeId,
  attr,
}: Pick<CollabAlternative, 'clientId' | 'version' | 'nodeId' | 'attr'>): string =>
  [clientId, version, nodeId, attr].join(':');

export const isCollabAlternative = (value: unknown): value is CollabAlternative =>
  isFields(value) &&
  typeof value['id'] === 'string' &&
  isVersion(value['version']) &&
  typeof value['nodeId'] === 'string' &&
  typeof value['attr'] === 'string' &&
  isAttrValue(value['value']) &&
  typeof value['clientId'] === 'string' &&
  isAuthor(value['author']) &&
  isMoment(value['createdAt']);

export const knownAlternatives = (values: readonly unknown[]): readonly CollabAlternative[] =>
  values.reduce<CollabAlternative[]>((known, value) => {
    if (isCollabAlternative(value)) {
      known.push(value);
    }
    return known;
  }, []);
