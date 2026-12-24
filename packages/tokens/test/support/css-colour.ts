import { clamp, max, min } from 'lodash-es';
import { oklabToSrgb, srgbToOklab } from '../../scale/oklab.ts';

export interface CssColour {
  readonly l: number;
  readonly a: number;
  readonly b: number;
  readonly alpha: number;
}

export type ColourLookup = (name: string) => CssColour;

export interface ColourScope {
  readonly lookup: ColourLookup;
  readonly dark: boolean;
}

type Channels = Readonly<Record<string, number>>;

interface Token {
  readonly text: string;
  readonly spaced: boolean;
}

const HALF = 0.5;
const SHOWN = 24;
const NUMBER = /^\d*\.?\d+$/;

const TOKEN = /(\s*)(--[\w-]+|[a-z][a-z-]*|\d*\.?\d+%?|[-+*/(),])/y;

const NAMED: Readonly<Record<string, CssColour>> = {
  white: { l: 1, a: 0, b: 0, alpha: 1 },
  black: { l: 0, a: 0, b: 0, alpha: 1 },
};

const READ_TEXTS = new Map<string, readonly Token[]>();

const tokensOf = (text: string): readonly Token[] => {
  const known = READ_TEXTS.get(text);

  if (known !== undefined) {
    return known;
  }

  const tokens: Token[] = [];
  let read = 0;

  TOKEN.lastIndex = 0;

  for (let match = TOKEN.exec(text); match !== null; match = TOKEN.exec(text)) {
    tokens.push({ text: match[2] ?? '', spaced: match[1] !== '' });
    read = TOKEN.lastIndex;
  }

  if (text.slice(read).trim() !== '') {
    throw new Error(`Unreadable CSS at "${text.slice(read, read + SHOWN)}"`);
  }

  READ_TEXTS.set(text, tokens);

  return tokens;
};

const applied = (name: string, values: readonly number[]): number => {
  const [first = 0, second = 0, third = 0] = values;

  switch (name) {
    case 'calc':
      return first;
    case 'sqrt':
      return Math.sqrt(first);
    case 'max':
      return max(values) ?? 0;
    case 'min':
      return min(values) ?? 0;
    case 'clamp':
      return Math.max(first, Math.min(second, third));
    default:
      throw new Error(`Unknown CSS function ${name}`);
  }
};

class ColourReader {
  private readonly tokens: readonly Token[];

  private readonly scope: ColourScope;

  private at = 0;

  constructor(text: string, scope: ColourScope) {
    this.tokens = tokensOf(text);
    this.scope = scope;
  }

  colour(): CssColour {
    const head = this.take();
    const named = NAMED[head];

    if (named !== undefined) {
      return named;
    }

    this.expect('(');

    switch (head) {
      case 'var':
        return this.closed(this.scope.lookup(this.take()));
      case 'light-dark':
        return this.closed(this.schemed());
      case 'oklab':
        return this.closed(this.relative());
      case 'color':
        return this.closed(this.relativeSrgb());
      case 'color-mix':
        return this.closed(this.mix());
      default:
        throw new Error(`Unknown CSS colour ${head}`);
    }
  }

  finished(): boolean {
    return this.at >= this.tokens.length;
  }

  private peek(): string {
    return this.tokens[this.at]?.text ?? '';
  }

  private spacedAround(): boolean {
    return (this.tokens[this.at]?.spaced ?? false) && (this.tokens[this.at + 1]?.spaced ?? false);
  }

  private take(): string {
    const token = this.peek();

    this.at += 1;

    return token;
  }

  private expect(token: string): void {
    const taken = this.take();

    if (taken !== token) {
      throw new Error(`Expected ${token}, read ${taken}`);
    }
  }

  private closed<T>(value: T): T {
    this.expect(')');

    return value;
  }

  private schemed(): CssColour {
    const light = this.colour();

    this.expect(',');

    const dark = this.colour();

    return this.scope.dark ? dark : light;
  }

  private relative(): CssColour {
    this.expect('from');

    const origin = this.colour();
    const channels: Channels = { ...origin };
    const l = this.slot(channels);
    const a = this.slot(channels);
    const b = this.slot(channels);

    if (this.peek() !== '/') {
      return { l: clamp(l, 0, 1), a, b, alpha: origin.alpha };
    }

    this.expect('/');

    return { l: clamp(l, 0, 1), a, b, alpha: clamp(this.slot(channels), 0, 1) };
  }

  private relativeSrgb(): CssColour {
    this.expect('from');

    const origin = this.colour();

    this.expect('srgb');

    const { red, green, blue } = oklabToSrgb(origin);
    const channels: Channels = { r: red, g: green, b: blue, alpha: origin.alpha };

    const colour = srgbToOklab({
      red: this.slot(channels),
      green: this.slot(channels),
      blue: this.slot(channels),
    });

    if (this.peek() !== '/') {
      return { ...colour, alpha: origin.alpha };
    }

    this.expect('/');

    return { ...colour, alpha: clamp(this.slot(channels), 0, 1) };
  }

  private mix(): CssColour {
    this.expect('in');
    this.expect('oklab');
    this.expect(',');

    const first = this.colour();
    const firstShare = this.share();

    this.expect(',');

    const second = this.colour();
    const share = firstShare ?? 1 - (this.share() ?? HALF);

    return {
      l: first.l * share + second.l * (1 - share),
      a: first.a * share + second.a * (1 - share),
      b: first.b * share + second.b * (1 - share),
      alpha: first.alpha * share + second.alpha * (1 - share),
    };
  }

  private share(): number | undefined {
    if (!this.peek().endsWith('%')) {
      return undefined;
    }

    return Number.parseFloat(this.take()) / 100;
  }

  private slot(channels: Channels): number {
    if (this.peek() === '(') {
      throw new Error('CSS reads brackets in a channel only inside calc()');
    }

    if (this.peek() !== '-') {
      return this.atom(channels);
    }

    this.take();

    const glued = !(this.tokens[this.at]?.spaced ?? true);

    if (!glued || !NUMBER.test(this.peek())) {
      throw new Error('CSS reads a minus in a channel only in front of a number');
    }

    return -this.atom(channels);
  }

  private sum(channels: Channels): number {
    let total = this.product(channels);

    while (this.peek() === '+' || this.peek() === '-') {
      if (!this.spacedAround()) {
        throw new Error(`CSS wants spaces around ${this.peek()} in a sum`);
      }

      total += this.take() === '+' ? this.product(channels) : -this.product(channels);
    }

    return total;
  }

  private product(channels: Channels): number {
    let total = this.unary(channels);

    while (this.peek() === '*' || this.peek() === '/') {
      total = this.take() === '*' ? total * this.unary(channels) : total / this.unary(channels);
    }

    return total;
  }

  private unary(channels: Channels): number {
    if (this.peek() !== '-') {
      return this.atom(channels);
    }

    this.take();

    return -this.unary(channels);
  }

  private atom(channels: Channels): number {
    const token = this.take();

    if (token === '(') {
      return this.closed(this.sum(channels));
    }

    if (this.peek() === '(') {
      this.take();

      return this.closed(applied(token, this.list(channels)));
    }

    const value = channels[token] ?? Number.parseFloat(token);

    if (Number.isNaN(value)) {
      throw new Error(`Unknown CSS value "${token}"`);
    }

    return value;
  }

  private list(channels: Channels): number[] {
    const values = [this.sum(channels)];

    while (this.peek() === ',') {
      this.take();
      values.push(this.sum(channels));
    }

    return values;
  }
}

export const readColour = (text: string, scope: ColourScope): CssColour => {
  const reader = new ColourReader(text, scope);
  const colour = reader.colour();

  if (!reader.finished()) {
    throw new Error(`CSS text goes on after the colour: ${text}`);
  }

  return colour;
};
