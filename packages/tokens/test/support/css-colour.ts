import { clamp, max, min, round } from 'lodash-es';
import { linearToOklab, oklabToLinear, oklabToSrgb, srgbToOklab } from '../../scale/oklab.ts';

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
  readonly mixDigits?: number | undefined;
}

type Channels = Readonly<Record<string, number>>;

interface Token {
  readonly text: string;
  readonly spaced: boolean;
}

export const ROUNDED_MIX_DIGITS = 3;

const HALF = 0.5;
const SHOWN = 24;
const NUMBER = /^\d*\.?\d+$/;

const TOKEN = /(\s*)(--[\w-]+|[a-z][a-z-]*|\d*\.?\d+%?|[-+*/(),])/y;

const NAMED: Readonly<Record<string, CssColour>> = {
  white: { l: 1, a: 0, b: 0, alpha: 1 },
  black: { l: 0, a: 0, b: 0, alpha: 1 },
};

const ARGUMENTS: Readonly<Partial<Record<string, number>>> = {
  calc: 1,
  sqrt: 1,
  pow: 2,
  clamp: 3,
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

const resultOf = (name: string, values: readonly number[]): number => {
  const [first = 0, second = 0, third = 0] = values;

  switch (name) {
    case 'calc':
      return first;
    case 'pow':
      return first ** second;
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

const applied = (name: string, values: readonly number[]): number => {
  const wanted = ARGUMENTS[name] ?? values.length;

  if (values.length !== wanted) {
    throw new Error(`CSS ${name}() takes ${wanted} values, read ${values.length}`);
  }

  const result = resultOf(name, values);

  if (!Number.isFinite(result)) {
    throw new Error(`CSS ${name}(${values.join(', ')}) is not a number`);
  }

  return result;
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
        return this.closed(this.relativeRgb());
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

  private relativeRgb(): CssColour {
    this.expect('from');

    const origin = this.colour();
    const linear = this.linearSpace();
    const [r, g, b] = linear ? oklabToLinear(origin) : Object.values(oklabToSrgb(origin));
    const channels: Channels = { r: r ?? 0, g: g ?? 0, b: b ?? 0, alpha: origin.alpha };
    const red = this.slot(channels);
    const green = this.slot(channels);
    const blue = this.slot(channels);
    const colour = linear ? linearToOklab(red, green, blue) : srgbToOklab({ red, green, blue });

    if (this.peek() !== '/') {
      return { ...colour, alpha: origin.alpha };
    }

    this.expect('/');

    return { ...colour, alpha: clamp(this.slot(channels), 0, 1) };
  }

  private linearSpace(): boolean {
    const space = this.take();

    if (space !== 'srgb' && space !== 'srgb-linear') {
      throw new Error(`Unknown CSS colour space ${space}`);
    }

    return space === 'srgb-linear';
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

    const firstCover = first.alpha * share;
    const secondCover = second.alpha * (1 - share);
    const alpha = firstCover + secondCover;
    const over = alpha === 0 ? 1 : alpha;

    return {
      l: (first.l * firstCover + second.l * secondCover) / over,
      a: (first.a * firstCover + second.a * secondCover) / over,
      b: (first.b * firstCover + second.b * secondCover) / over,
      alpha: this.mixedAlpha(alpha),
    };
  }

  private mixedAlpha(alpha: number): number {
    const { mixDigits } = this.scope;

    return mixDigits === undefined ? alpha : round(alpha, mixDigits);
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
