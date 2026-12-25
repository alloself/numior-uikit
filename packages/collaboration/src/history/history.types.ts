import type { DocJSON } from '@numior/editor-core';
import type { CollabAlternative } from '../client/client.types';
import type { PresenceUser } from '../editor/presence.types';

export interface DocumentVersion {
  readonly id: string;
  readonly author: PresenceUser;
  readonly createdAt: string;
  readonly label?: string | undefined;
}

export interface NewDocumentVersion {
  readonly document: DocJSON;
  readonly author: PresenceUser;
  readonly label?: string | undefined;
}

export type AlternativeEvent =
  | {
      readonly kind: typeof AlternativeEventKind.Changed;
      readonly alternative: CollabAlternative;
    }
  | { readonly kind: typeof AlternativeEventKind.Removed; readonly id: string };

export interface AlternativesAdapter {
  list(doc: string, signal: AbortSignal): Promise<readonly CollabAlternative[]>;
  add(doc: string, alternatives: readonly CollabAlternative[], signal: AbortSignal): Promise<void>;
  remove(doc: string, id: string, signal: AbortSignal): Promise<void>;
  subscribe?(doc: string, listener: (event: AlternativeEvent) => void): () => void;
}

export interface HistoryAdapter {
  versions(doc: string, signal: AbortSignal): Promise<readonly DocumentVersion[]>;
  load(doc: string, id: string, signal: AbortSignal): Promise<DocJSON>;
  save?(doc: string, version: NewDocumentVersion): Promise<DocumentVersion>;
  readonly alternatives?: AlternativesAdapter | undefined;
}

export const AlternativeEventKind = { Changed: 'changed', Removed: 'removed' } as const;
