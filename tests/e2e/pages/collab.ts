import {
  expect,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type JSHandle,
  type Locator,
  type Page,
  type WebSocketRoute,
} from '@playwright/test';
import { boxOf } from '../helpers/geometry';
import { BookSection } from './book';
import { ARROWS, type ArrowDirection } from '../helpers/keyboard';

export interface TextEdges {
  readonly left: number;
  readonly right: number;
}

const COLLAB_PORT = process.env.COLLAB_PORT ?? '4175';

export const RECONNECT_TIMEOUT = 20_000;

const TYPING_PAUSE = 8;

const FIRST_WORD = { x: 12, y: 10 };

const LAG_FRAMES = 12;

const DRIFT_FRAMES = 30;

const LINE_START = 4;

const ALONE_MS = 300;

const isCollabServer = (url: URL): boolean => url.port === COLLAB_PORT;

export const unsentStepsOf = (name: string): Promise<number> =>
  new Promise<number>((resolve) => {
    const opening = indexedDB.open(`nui-offline:${name}`);

    opening.addEventListener('success', () => {
      const reading = opening.result.transaction('outbox').objectStore('outbox').get('current');

      reading.addEventListener('success', () => {
        const steps: unknown = reading.result?.steps;

        opening.result.close();
        resolve(Array.isArray(steps) ? steps.length : 0);
      });
    });
  });

export class CollabClient {
  private readonly sockets = new Set<WebSocketRoute>();
  private reachable = true;
  private keyboard: CDPSession | undefined;
  private compositions: JSHandle<string[]> | undefined;

  readonly editor: Locator;
  readonly status: Locator;
  readonly avatars: Locator;
  readonly carets: Locator;
  readonly selections: Locator;
  readonly copy: Locator;
  readonly comments: Locator;
  readonly threads: Locator;
  readonly discussions: Locator;
  readonly marks: Locator;
  readonly history: Locator;
  readonly versions: Locator;
  readonly additions: Locator;
  readonly overwritten: Locator;
  readonly report: Locator;
  readonly failure: Locator;
  readonly readOnlyDocument: Locator;
  readonly pushedLines: Locator;
  readonly bullets: Locator;
  readonly todos: Locator;

  constructor(
    readonly page: Page,
    readonly context: BrowserContext,
  ) {
    this.editor = page.locator('.nui-editor [contenteditable="true"]');
    this.status = page.getByTestId('collab-status');
    this.copy = page.getByTestId('collab-copy');
    this.avatars = page.locator('.nui-avatar');
    this.carets = page.locator('.nui-collab-carets__caret');
    this.selections = page.locator('.nui-collab-selection');
    this.comments = page.locator('.nui-collab-comment-popover');
    this.threads = this.comments.locator('.nui-collab-comments__thread');
    this.discussions = page.locator('.collab__discussions');
    this.marks = page.locator('.nui-editor__comment');
    this.history = page.locator('.nui-collab-history');
    this.versions = this.history.getByRole('option');
    this.additions = this.history.locator('.nui-diff--added');
    this.overwritten = this.history.locator('.nui-collab-history__alternative');
    this.report = page.locator('.nui-collab-report');
    this.failure = page.getByTestId('collab-failure');
    this.readOnlyDocument = page.locator('.nui-editor--readonly');
    this.pushedLines = this.editor.locator('.nui-editor__pushed');
    this.bullets = this.editor.locator('.nui-content__item');
    this.todos = this.editor.locator('.nui-content__todo');
  }

  paragraph(index: number): Locator {
    return this.editor.locator('p').nth(index);
  }

  tableCell(row: number, col: number): Locator {
    return this.page.locator('.nui-editor .nui-table tbody tr').nth(row).locator('td').nth(col);
  }

  tablePeer(name: string): Locator {
    return this.page.locator('.nui-editor .nui-table__pane--body .nui-table-peers__cell', {
      hasText: name,
    });
  }

  async tablePeerDrift(name: string, row: number, col: number): Promise<number> {
    const [frame, cell] = await Promise.all([
      boxOf(this.tablePeer(name)),
      boxOf(this.tableCell(row, col)),
    ]);

    return Math.max(
      Math.abs(frame.x - cell.x),
      Math.abs(frame.y - cell.y),
      Math.abs(frame.width - cell.width),
      Math.abs(frame.height - cell.height),
    );
  }

  async backToText(): Promise<void> {
    await this.editor.locator('p').last().click();
  }

  async insertTable(): Promise<void> {
    await this.editor.click();
    await this.page.keyboard.type('/table');
    await this.page.keyboard.press('Enter');
    await this.tableCell(0, 0).waitFor();
  }

  async setCell(row: number, col: number, text: string): Promise<void> {
    await this.tableCell(row, col).click();
    await this.page.keyboard.type(text);
    await this.page.keyboard.press('Enter');
  }

  async putBack(index: number): Promise<void> {
    await this.overwritten.nth(index).getByRole('button', { name: 'Вернуть' }).click();
  }

  caretOf(name: string): Locator {
    return this.carets.filter({ hasText: name });
  }

  async write(text: string): Promise<void> {
    await this.editor.click();
    await this.page.keyboard.type(text);
  }

  async newLine(text: string): Promise<void> {
    await this.page.keyboard.press('Enter');
    await this.page.keyboard.type(text);
  }

  async endOf(index: number): Promise<void> {
    await this.paragraph(index).click();
    await this.page.keyboard.press('End');
  }

  async appendTo(index: number, text: string): Promise<void> {
    await this.endOf(index);
    await this.page.keyboard.type(text);
  }

  async caretLag(name: string, line: string, act: () => Promise<void>): Promise<number> {
    const lag = await this.page.evaluateHandle(
      ({ who, text, frames }) => ({
        measured: new Promise<number>((resolve) => {
          const offsets: number[] = [];

          const sample = (): void => {
            const caret = [...document.querySelectorAll('.nui-collab-carets__caret')].find((each) =>
              each.textContent.includes(who),
            );

            const paragraph = [...document.querySelectorAll('.nui-editor p')].find(
              (each) => each.textContent === text,
            );

            if (caret !== undefined && paragraph !== undefined) {
              offsets.push(
                caret.getBoundingClientRect().top - paragraph.getBoundingClientRect().top,
              );
            }

            if (offsets.length < frames) {
              requestAnimationFrame(sample);
              return;
            }

            const settled = offsets.at(-1) ?? 0;

            resolve(Math.max(...offsets.map((offset) => Math.abs(offset - settled))));
          };

          document.addEventListener(
            'keydown',
            () => {
              requestAnimationFrame(sample);
            },
            { capture: true, once: true },
          );
        }),
      }),
      { who: name, text: line, frames: LAG_FRAMES },
    );

    await act();

    return lag.evaluate((held) => held.measured);
  }

  async indentLinesUnderReducedMotion(indent: number): Promise<void> {
    await this.page.addStyleTag({
      content: `@media (prefers-reduced-motion: reduce) { .nui-editor p { padding-inline-start: ${String(indent)}px; } }`,
    });

    await this.page.emulateMedia({ reducedMotion: 'reduce' });
  }

  textEnd(index: number): Promise<number> {
    return this.paragraph(index).evaluate((line) => {
      const range = document.createRange();

      range.selectNodeContents(line);
      return range.getBoundingClientRect().right;
    });
  }

  async caretFromTextEnd(name: string, index: number): Promise<number> {
    const [caret, end] = await Promise.all([boxOf(this.caretOf(name)), this.textEnd(index)]);

    return Math.abs(caret.x - end);
  }

  async pushLine(index: number): Promise<void> {
    const box = await boxOf(this.paragraph(index));

    await this.page.mouse.move(box.x + LINE_START, box.y + box.height / 2);
    await expect(this.pushedLines).toHaveCount(1);
  }

  async letLineGo(): Promise<void> {
    await this.page.mouse.move(0, 0);
    await expect(this.pushedLines).toHaveCount(0);
  }

  async caretDrift(name: string, index: number, act: () => Promise<void>): Promise<number> {
    const drift = await this.paragraph(index).evaluateHandle((line, who) => {
      const offsets: number[] = [];
      let rest = Number.POSITIVE_INFINITY;
      let finish: ((worst: number) => void) | undefined;

      const sample = (): void => {
        const caret = [...document.querySelectorAll('.nui-collab-carets__caret')].find((each) =>
          each.textContent.includes(who),
        );

        const range = document.createRange();

        range.selectNodeContents(line);

        if (caret !== undefined) {
          offsets.push(caret.getBoundingClientRect().left - range.getBoundingClientRect().right);
        }

        rest -= 1;

        if (rest <= 0) {
          const [base = 0] = offsets;

          finish?.(offsets.reduce((worst, offset) => Math.max(worst, Math.abs(offset - base)), 0));
          return;
        }

        requestAnimationFrame(() => {
          setTimeout(sample);
        });
      };

      sample();

      return {
        settled: (frames: number) =>
          new Promise<number>((resolve) => {
            rest = frames;
            finish = resolve;
          }),
      };
    }, name);

    await act();

    return drift.evaluate((held, frames) => held.settled(frames), DRIFT_FRAMES);
  }

  async prependTo(index: number, text: string): Promise<void> {
    await this.paragraph(index).click();
    await this.page.keyboard.press('Home');
    await this.page.keyboard.type(text);
  }

  async splitAt(index: number, offset: number): Promise<void> {
    await this.paragraph(index).click();
    await this.page.keyboard.press('Home');

    for (let step = 0; step < offset; step += 1) {
      await this.page.keyboard.press('ArrowRight');
    }

    await this.page.keyboard.press('Enter');
  }

  async startComposing(text: string): Promise<void> {
    this.compositions ??= await this.page.evaluateHandle(() => {
      const started: string[] = [];

      document.addEventListener('compositionstart', (event) => {
        started.push(event.type);
      });

      return started;
    });

    this.keyboard ??= await this.page.context().newCDPSession(this.page);

    await this.keyboard.send('Input.imeSetComposition', {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    });
  }

  async commitComposed(text: string): Promise<void> {
    await this.keyboard?.send('Input.insertText', { text });
  }

  async compositionsStarted(): Promise<number> {
    return (await this.compositions?.evaluate((started) => started.length)) ?? 0;
  }

  async appendToEach(indices: readonly number[], text: string): Promise<void> {
    for (const index of indices) {
      await this.appendTo(index, text);
    }
  }

  async pressKeys(keys: Iterable<string>): Promise<void> {
    for (const key of keys) {
      await this.page.keyboard.press(key);
    }
  }

  async keepTyping(text: string): Promise<void> {
    await this.page.keyboard.type(text, { delay: TYPING_PAUSE });
  }

  async keepTypingUntil(key: string, done: Promise<void>): Promise<void> {
    const stop = new AbortController();

    const type = async (): Promise<void> => {
      while (!stop.signal.aborted) {
        await this.page.keyboard.type(key, { delay: TYPING_PAUSE });
      }
    };

    await Promise.all([
      done.finally(() => {
        stop.abort();
      }),
      type(),
    ]);
  }

  async selectLine(index: number): Promise<void> {
    await this.paragraph(index).click();
    await this.selectCurrentLine();
  }

  async selectCurrentLine(): Promise<void> {
    await this.page.keyboard.press('Home');
    await this.page.keyboard.press('Shift+End');
  }

  async typeText(text: string): Promise<void> {
    await this.page.keyboard.type(text);
  }

  async moveCaret(direction: ArrowDirection): Promise<void> {
    await this.page.keyboard.press(ARROWS[direction]);
  }

  async pressEnter(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async pressEscape(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async indentItem(): Promise<void> {
    await this.page.keyboard.press('Tab');
  }

  async pauseBeforeOthersJoin(): Promise<void> {
    await this.page.waitForTimeout(ALONE_MS);
  }

  hasFinePointer(): Promise<boolean> {
    return this.page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  }

  async writeLines(count: number): Promise<void> {
    await this.editor.click();

    for (const line of Array.from({ length: count }, (_, index) => `Строка ${String(index)}`)) {
      await this.page.keyboard.insertText(line);
      await this.page.keyboard.press('Enter');
    }
  }

  async selectEverything(): Promise<void> {
    await this.page.keyboard.press('ControlOrMeta+a');
  }

  async scrollToMiddle(): Promise<void> {
    await this.page.evaluate(() => {
      scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) / 2 });
    });
  }

  async selectionBar(): Promise<Locator> {
    const fine = await this.page.evaluate(() => matchMedia('(pointer: fine)').matches);

    return this.page.locator(fine ? '.nui-editor-bubble' : '.nui-editor__toolbar');
  }

  async startComment(): Promise<void> {
    const bar = await this.selectionBar();

    await bar.getByRole('button', { name: 'Добавить комментарий' }).click();
    await this.comments.getByRole('textbox').waitFor();
  }

  async addComment(body: string): Promise<void> {
    await this.startComment();
    await this.comments.getByRole('textbox').fill(body);
    await this.comments.getByRole('button', { name: 'Отправить' }).click();
  }

  async enterDiscussion(): Promise<void> {
    await this.page.keyboard.press('Tab');
  }

  async leaveWithKeyboard(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async clickAway(): Promise<void> {
    await this.status.click();
  }

  async openMark(index: number): Promise<void> {
    await this.marks.nth(index).click();
    await this.threads.waitFor();
  }

  layoutWidth(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.clientWidth);
  }

  async openDiscussions(): Promise<void> {
    await this.page.getByRole('button', { name: 'Обсуждения' }).click();
  }

  async pressInDiscussion(index: number, name: string): Promise<void> {
    await this.discussions
      .locator('.nui-collab-comments__thread')
      .nth(index)
      .getByRole('button', { name })
      .click();
  }

  async replyTo(index: number, body: string): Promise<void> {
    const thread = this.threads.nth(index);

    await thread.getByRole('button', { name: 'Ответить' }).click();
    await thread.getByRole('textbox').fill(body);
    await thread.getByRole('button', { name: 'Отправить' }).click();
  }

  async pressInThread(index: number, name: string): Promise<void> {
    await this.threads.nth(index).getByRole('button', { name }).click();
  }

  async saveVersion(count: number): Promise<void> {
    await this.history.getByRole('button', { name: 'Сохранить версию' }).click();
    await expect(this.versions).toHaveCount(count);
  }

  async pickVersion(index: number): Promise<void> {
    await this.versions.nth(index).click();
  }

  async restoreVersion(): Promise<void> {
    await this.history.getByRole('button', { name: 'Восстановить эту версию' }).click();
  }

  text(): Promise<string> {
    return this.editor.innerText();
  }

  textEdges(index: number): Promise<TextEdges> {
    return this.paragraph(index).evaluate((element) => {
      const range = element.ownerDocument.createRange();

      range.selectNodeContents(element);

      const { left, right } = range.getBoundingClientRect();

      return { left, right };
    });
  }

  async setDirection(direction: 'ltr' | 'rtl'): Promise<void> {
    await this.page.evaluate((value) => {
      document.documentElement.dir = value;
    }, direction);
  }

  async setTheme(theme: 'light' | 'dark'): Promise<void> {
    await this.page.evaluate((value) => {
      const root = document.documentElement.classList;

      root.remove('nui-theme--light', 'nui-theme--dark', 'nui-theme--system');
      root.add(`nui-theme--${value}`);
    }, theme);
  }

  async routeServer(): Promise<void> {
    await this.page.routeWebSocket(isCollabServer, (socket) => {
      if (this.reachable) {
        this.sockets.add(socket);
        socket.connectToServer();
      } else {
        void socket.close();
      }
    });
  }

  async disconnect(): Promise<void> {
    this.reachable = false;
    await Promise.all([...this.sockets].map((socket) => socket.close()));
    this.sockets.clear();
    await expect(this.status).toHaveText('offline');
  }

  allowConnection(): void {
    this.reachable = true;
  }

  async reconnect(): Promise<void> {
    this.allowConnection();
    await expect(this.status).toHaveText('online', { timeout: RECONNECT_TIMEOUT });
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.editor.waitFor();
  }

  async secondTab(): Promise<CollabClient> {
    const page = await this.context.newPage();
    const tab = new CollabClient(page, this.context);

    await page.goto(this.page.url());
    await tab.editor.waitFor();

    return tab;
  }

  async loseSync(): Promise<void> {
    await this.page.getByTestId('collab-garble').click();
    await expect(this.status).toHaveText('failed');
  }

  async openAgain(): Promise<void> {
    await this.failure.getByRole('button', { name: 'Открыть заново' }).click();
    await expect(this.status).toHaveText('online', { timeout: RECONNECT_TIMEOUT });
  }

  async selectWordInCopy(index: number): Promise<void> {
    await this.readOnlyDocument.locator('p').nth(index).dblclick({ position: FIRST_WORD });
  }

  async openWithPlugin(version: number): Promise<void> {
    const url = new URL(this.page.url());

    url.searchParams.set('plugin', String(version));
    await this.page.goto(url.toString());
  }

  unsentSteps(doc: string): Promise<number> {
    return this.page.evaluate(unsentStepsOf, doc);
  }

  leave(): Promise<void> {
    return this.context.close();
  }
}

export class CollabBook {
  readonly sheet: BookSection;

  constructor(readonly client: CollabClient) {
    this.sheet = new BookSection(client.page, 'collab-book');
  }

  get tabs(): Locator {
    return this.sheet.sheet.getByRole('tab');
  }

  get peers(): Locator {
    return this.client.page.getByTestId('collab-peers').locator('.nui-avatar');
  }

  peerFrame(name: string): Locator {
    return this.sheet.sheet.locator('.nui-table-peers__cell', { hasText: name });
  }

  peerAreas(): Locator {
    return this.sheet.sheet.locator('.nui-table-peers__area');
  }

  async peerFrameStops(name: string, act: () => Promise<void>): Promise<number> {
    const stops = await this.client.page.evaluateHandle(
      ({ who, frames }) => ({
        measured: new Promise<number>((resolve) => {
          const frame = [...document.querySelectorAll('.nui-table-peers__cell')].find((each) =>
            each.textContent.includes(who),
          );

          if (frame === undefined) {
            resolve(0);
            return;
          }

          const seen = new Set<number>();
          let left = frames;

          const sample = (): void => {
            seen.add(Math.round(frame.getBoundingClientRect().left));
            left -= 1;

            if (left > 0) {
              requestAnimationFrame(sample);
              return;
            }

            resolve(seen.size);
          };

          const observer = new MutationObserver(() => {
            observer.disconnect();
            requestAnimationFrame(sample);
          });

          observer.observe(frame, { attributes: true, attributeFilter: ['style'] });
        }),
      }),
      { who: name, frames: LAG_FRAMES },
    );

    await act();

    return stops.evaluate((held) => held.measured);
  }

  async undo(): Promise<void> {
    await this.client.page.keyboard.press('Control+z');
  }
}

export class CollabRoom {
  private readonly clients: CollabClient[] = [];

  constructor(
    private readonly browser: Browser,
    private doc: string,
  ) {}

  get name(): string {
    return this.doc;
  }

  useServerWithoutLog(): void {
    this.doc = `forgetful-${this.doc}`;
  }

  async joinOffline(user: string): Promise<CollabClient> {
    const client = await this.open(
      new URLSearchParams({ doc: this.doc, user, offline: '1' }),
      true,
    );

    await client.editor.waitFor();

    return client;
  }

  async join(user: string): Promise<CollabClient> {
    const client = await this.open(new URLSearchParams({ doc: this.doc, user }), false);

    await client.editor.waitFor();

    return client;
  }

  async joinBook(user: string): Promise<CollabBook> {
    const query = new URLSearchParams({ doc: `book-${this.doc}`, user, book: '1' });
    const client = await this.open(query, true);
    const book = new CollabBook(client);

    await book.sheet.grid.waitFor();

    return book;
  }

  async joinBeside(client: CollabClient, user: string): Promise<CollabClient> {
    const beside = await this.open(
      new URLSearchParams({ doc: this.doc, user }),
      false,
      client.context,
    );

    await beside.editor.waitFor();

    return beside;
  }

  private async open(
    query: URLSearchParams,
    routed: boolean,
    shared?: BrowserContext,
  ): Promise<CollabClient> {
    const context = shared ?? (await this.browser.newContext());
    const page = await context.newPage();
    const client = new CollabClient(page, context);

    if (routed) {
      await client.routeServer();
    }

    this.clients.push(client);
    await page.goto(`/collab?${query.toString()}`);

    return client;
  }

  async close(): Promise<void> {
    await Promise.all(this.clients.map((client) => client.context.close()));
  }
}
