import { contentSchema } from '@numior/content';
import { createEmptyDoc } from '@numior/editor-core';
import { workbookAuthority } from '@numior/spreadsheet/core';
import { editorAuthority } from '../src/room/authority.ts';
import { createRoom, type RoomAuthority } from '../src/room/room.ts';
import { startCollabServer, type CollabServer } from './server.ts';

const BOOK_PREFIX = 'book';

const FORGETFUL_PREFIX = 'forgetful';

const authorityFor = (doc: string): RoomAuthority =>
  doc.startsWith(BOOK_PREFIX)
    ? workbookAuthority([{ kind: 'addSheet', name: 'Sheet1', index: 0 }])
    : editorAuthority(createEmptyDoc(contentSchema));

export const startReferenceServer = (
  port: number,
  onError?: (error: unknown) => void,
): Promise<CollabServer> =>
  startCollabServer({
    port,
    onError,
    roomFor: (doc) =>
      createRoom(authorityFor(doc), doc.startsWith(FORGETFUL_PREFIX) ? { keepLog: 0 } : {}),
  });
