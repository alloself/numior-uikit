import { afterEach, describe, expect, it } from 'vite-plus/test';
import {
  createMetaKey,
  decorationSet,
  definePlugin,
  inlineDecoration,
  textSelection,
  wrapInBlock,
  type DecorationSet,
  type ElementNode,
  type Plugin,
} from '../src';
import { fixtureSchema } from '../src/fixtures';
import { EditorViewDriver } from './drivers/view';
import { buildWith } from './support/notes';

const { doc, node } = buildWith(fixtureSchema);

const BOLD = { type: 'bold', attrs: {} };

const paint = createMetaKey<DecorationSet>('paint');

const painter = (): Plugin => {
  const plugin: Plugin<DecorationSet> = definePlugin<DecorationSet>({
    name: 'painter',
    state: {
      init: () => decorationSet([inlineDecoration(1, 4, 'note')]),
      apply: (tr, value) => tr.getMeta(paint) ?? value.map(tr.mapping),
    },
    props: { decorations: (state): DecorationSet | undefined => plugin.getState(state) },
  });

  return plugin;
};

let driver: EditorViewDriver | undefined;

const mounted = (root: ElementNode, plugins: readonly Plugin[] = []): EditorViewDriver => {
  driver = EditorViewDriver.mount(root, fixtureSchema, plugins);
  return driver;
};

afterEach(() => {
  driver?.destroy();
  driver = undefined;
});

const line = (text: string): ElementNode => doc(node('paragraph', [text]));

const twoLines = (): ElementNode => doc(node('paragraph', ['ab']), node('paragraph', ['cd']));

describe('a word being composed while someone else edits the same line', () => {
  it('stays through letters put inside it and lets both stand at the end', async () => {
    const view = mounted(line('a word here'));

    view.place(7);
    await view.recompose(0, 'a WORLD here', 7);
    view.changeOutside((tr) => tr.insertText('XY', 5));

    const shown = view.domTexts;

    await view.finishComposing();

    expect(shown).toEqual(['a WORLD here']);
    expect(view.modelTexts).toEqual(['a WORLDXY here']);
    expect(view.domTexts).toEqual(['a WORLDXY here']);
    expect(view.selection).toEqual(textSelection(8));
  });

  it('stays when the word it grew from is deleted and the text goes on changing', async () => {
    const view = mounted(line('a word here'));

    view.place(7);
    await view.recompose(0, 'a СЛОВО here', 7);
    view.changeOutside((tr) => tr.delete(3, 8));
    view.changeOutside((tr) => tr.insertText('not ', 1));

    const shown = view.domTexts;

    await view.finishComposing();

    expect(shown).toEqual(['a СЛОВО here']);
    expect(view.modelTexts).toEqual(['not a СЛОВОhere']);
    expect(view.domTexts).toEqual(view.modelTexts);
  });

  it('stays when the letters next to it turn bold', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');

    const composed = view.domTextNode(0);

    view.changeOutside((tr) => tr.addMark(1, 3, BOLD));

    const kept = view.domTextNode(0);

    await view.finishComposing();

    expect(kept).toBe(composed);
    expect(view.modelTexts).toEqual(['abй', 'cd']);
    expect(view.markup).toContain('<strong>ab');
    expect(view.selection).toEqual(textSelection(4));
  });

  it('stays when the rest of the line is deleted', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');

    const composed = view.domTextNode(0);

    view.changeOutside((tr) => tr.delete(1, 3));

    const kept = view.domTextNode(0);

    await view.finishComposing();

    expect(kept).toBe(composed);
    expect(view.modelTexts).toEqual(['й', 'cd']);
    expect(view.domTexts).toEqual(['й', 'cd']);
    expect(view.selection).toEqual(textSelection(2));
  });

  it('stays in a line with a highlight and paints the line anew at the end', async () => {
    const view = mounted(line('one two'), [painter()]);

    view.place(8);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.insertText('B>', 1));

    const shown = view.domTexts;

    await view.finishComposing();

    expect(shown).toEqual(['one twoй']);
    expect(view.modelTexts).toEqual(['B>one twoй']);

    expect(view.markup).toBe('<p><span>B&gt;<span class="note">one</span> twoй</span></p>');
    expect(view.selection).toEqual(textSelection(11));
  });

  it('stays when the line becomes a heading', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');

    view.changeOutside((tr) =>
      tr.setNodesMarkup([{ pos: 0, type: 'heading', attrs: { level: 2 } }]),
    );

    const shown = view.markup;

    await view.finishComposing();

    expect(shown).toBe('<p>abй</p><p>cd</p>');
    expect(view.markup).toBe('<h2>abй</h2><p>cd</p>');
    expect(view.selection).toEqual(textSelection(4));
  });

  it('is written into the line when the line moves into a quote', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    view.runOutside(wrapInBlock('blockquote'));
    await view.finishComposing();

    expect(view.markup).toBe('<blockquote><p>abй</p></blockquote><p>cd</p>');
    expect(view.view.composing).toBe(false);
  });

  it('goes to the caret when the line is split before it', async () => {
    const view = mounted(line('one two'));

    view.place(8);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.split(4));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['one', ' twoй']);
    expect(view.domTexts).toEqual(['one', ' twoй']);
    expect(view.selection).toEqual(textSelection(11));
  });

  it('goes to the caret when the line is joined to the one above it', async () => {
    const view = mounted(twoLines());

    view.place(7);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.join(4));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['abcdй']);
    expect(view.domTexts).toEqual(['abcdй']);
    expect(view.selection).toEqual(textSelection(6));
  });

  it('stays at the caret when one change edits the line on both sides of it', async () => {
    const view = mounted(line('one two three'));

    view.place(8);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.insertText('!', 14).insertText('O', 1, 2));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['One twoй three!']);
    expect(view.selection).toEqual(textSelection(9));
  });

  it('replaces the word it grew from when the line is split before that word', async () => {
    const view = mounted(line('a word here'));

    view.place(7);
    await view.recompose(0, 'a WORLD here', 7);
    view.changeOutside((tr) => tr.split(3));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['a ', 'WORLD here']);
    expect(view.domTexts).toEqual(view.modelTexts);
  });

  it('replaces the selected word when the line is split before it', async () => {
    const view = mounted(line('a word here'));

    view.place(3, 7);
    await view.recompose(0, 'a WORLD here', 7);
    view.changeOutside((tr) => tr.split(3));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['a ', 'WORLD here']);
  });

  it('leaves the caret inside the line where the person put it', async () => {
    const view = mounted(line('an'));

    view.place(2);
    await view.startComposing('n');
    view.changeOutside((tr) => tr.addMark(1, 3, BOLD));
    await view.finishComposing();
    view.type('t');

    expect(view.modelTexts).toEqual(['antn']);
  });

  it('stays before the line that someone else starts right after it', async () => {
    const view = mounted(line('one'));

    view.place(4);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.split(4));
    view.changeOutside((tr) => tr.insertText('two', 6));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['oneй', 'two']);
    expect(view.selection).toEqual(textSelection(5));
  });

  it('stays in the line it was started in when the click before it was not read yet', async () => {
    const view = mounted(twoLines());

    view.place(3);
    view.pointInDom(7);
    await view.startComposing('й');
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['ab', 'cdй']);
    expect(view.selection).toEqual(textSelection(8));
  });

  it('goes away with the line that is deleted', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.delete(0, 4));
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['cd']);
    expect(view.domTexts).toEqual(['cd']);
    expect(view.view.composing).toBe(false);
  });

  it('answers with positions of the document while the line on the screen is behind it', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    view.changeOutside((tr) => tr.addMark(1, 2, BOLD));
    view.changeOutside((tr) => tr.insertText('XYZ', 1));

    const composed = view.domTextNode(0);

    expect(view.view.domAtPos(6)).toEqual({ node: composed, offset: 2 });
    expect(view.view.domAtPos(2)).toEqual({ node: composed, offset: 0 });
    expect(view.view.posAtDOM(composed, 1)).toBe(5);
    expect(view.view.domAtPos(8).node.textContent).toBe('cd');
  });
});

describe('the text on the screen while a word is composed', () => {
  it('has a place for every position of the document when the word grew shorter', async () => {
    const view = mounted(line('a word'));

    view.layText({ collapsedHeight: 20 });
    view.place(7);
    await view.recompose(0, 'a に', 3);

    const composed = view.domTextNode(0);

    expect(view.view.domAtPos(7)).toEqual({ node: composed, offset: 3 });
    expect(view.view.coordsAtPos(7)).toBeDefined();
  });

  it('is not finished early when the browser itself took the line off the page', async () => {
    const view = mounted(twoLines());

    view.place(7);
    view.startComposition();
    view.blocks[1]?.remove();
    view.changeOutside((tr) => tr.insertText('X', 1));
    await Promise.resolve();

    expect(view.view.composing).toBe(true);
  });
});

describe('a composition that ends without a word from the keyboard', () => {
  it('is finished by the next key', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    view.press('ArrowLeft');

    expect(view.view.composing).toBe(false);
    expect(view.modelTexts).toEqual(['abй', 'cd']);
  });

  it('is finished by the next composition', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    await view.startComposing('ц');
    await view.finishComposing();

    expect(view.modelTexts).toEqual(['abйц', 'cd']);
  });

  it('goes on while the keys belong to the keyboard that composes', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    view.press('Process');
    view.press('Unidentified');

    expect(view.view.composing).toBe(true);
  });

  it('leaves the caret in its place when the word was taken back', async () => {
    const view = mounted(twoLines());

    view.place(3);
    await view.startComposing('й');
    await view.editDom(0, 'ab');
    view.selectInDom(3);
    await view.finishComposing();

    expect(view.domSpan).toEqual({ anchor: 3, head: 3 });
    expect(view.selection).toEqual(textSelection(3));
  });
});
