import { CommentEventKind } from '@numior/collaboration';
import type { CommentThread, CommentsAdapter } from '@numior/collaboration';
import { RecordEventKind, sharedRecords } from './shared-records';

const newId = (): string => Math.random().toString(36).slice(2, 10);

const now = (): string => new Date().toISOString();

export const fakeComments = (): CommentsAdapter => {
  const threads = sharedRecords<CommentThread>('nui-collab-comments');

  const updated = (
    doc: string,
    id: string,
    change: (thread: CommentThread) => CommentThread,
  ): CommentThread => {
    const thread = threads.find(doc, id);

    if (thread === undefined) {
      throw new Error('The thread is gone');
    }

    const next = change(thread);

    threads.put(doc, next);
    return next;
  };

  return {
    list: threads.list,
    create: (doc, comment) => {
      const thread = { ...comment, id: newId(), createdAt: now(), resolved: false, replies: [] };

      threads.put(doc, thread);
      return Promise.resolve(thread);
    },
    reply: (doc, id, reply) =>
      Promise.resolve(
        updated(doc, id, (thread) => ({
          ...thread,
          replies: [...thread.replies, { ...reply, id: newId(), createdAt: now() }],
        })),
      ),
    resolve: (doc, id, resolved) =>
      Promise.resolve(updated(doc, id, (thread) => ({ ...thread, resolved }))),
    remove: (doc, id) => {
      threads.remove(doc, id);
      return Promise.resolve();
    },
    move: (doc, id, anchor) => {
      updated(doc, id, (thread) => ({ ...thread, anchor }));
      return Promise.resolve();
    },
    subscribe: (doc, listener) =>
      threads.subscribe(doc, (event) => {
        listener(
          event.kind === RecordEventKind.Changed
            ? { kind: CommentEventKind.Changed, thread: event.record }
            : { kind: CommentEventKind.Removed, id: event.id },
        );
      }),
  };
};
