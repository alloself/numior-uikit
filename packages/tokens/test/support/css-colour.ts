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

const TOKEN = /\s*(--[\w-]+|[a-z][a-z-]*|\d*\.?\d+%?|[-+*/(),])/y;

const NAMED: Readonly<Record<string, CssColour>> = {
  white: { l: 1, a: 0, b: 0, alpha: 1 },
  black: { l: 0, a: 0, b: 0, alpha: 1 },
};

const tokensOf = (text: string): string[] => {
  const tokens: string[] = [];

  TOKEN.lastIndex = 0;

  for (let match = TOKEN.exec(text); match !== null; match = TOKEN.exec(text)) {
    tokens.push(match[1] ?? '');
  }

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
      return Math.max(first, second);
    case 'min':
      return Math.min(first, second);
    case 'clamp':
      return Math.min(Math.max(first, second), third);
    default:
      throw new Error(`Unknown CSS function ${name}`);
  }
};

class ColourReader {
  private readonly tokens: readonly string[];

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
      case 'color-mix':
        return this.closed(this.mix());
      default:
        throw new Error(`Unknown CSS colour ${head}`);
    }
  }

  private peek(): string {
    return this.tokens[this.at] ?? '';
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
    const l = this.unary(channels);
    const a = this.unary(channels);
    const b = this.unary(channels);

    if (this.peek() !== '/') {
      return { l, a, b, alpha: origin.alpha };
    }

    this.expect('/');

    return { l, a, b, alpha: this.unary(channels) };
  }

  private mix(): CssColour {
    this.expect('in');
    this.expect('oklab');
    this.expect(',');

    const first = this.colour();
    const share = Number.parseFloat(this.take()) / 100;

    this.expect(',');

    const second = this.colour();

    return {
      l: first.l * share + second.l * (1 - share),
      a: first.a * share + second.a * (1 - share),
      b: first.b * share + second.b * (1 - share),
      alpha: first.alpha * share + second.alpha * (1 - share),
    };
  }

  private sum(channels: Channels): number {
    let total = this.product(channels);

    while (this.peek() === '+' || this.peek() === '-') {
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

    return channels[token] ?? Number.parseFloat(token);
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

export const readColour = (text: string, scope: ColourScope): CssColour =>
  new ColourReader(text, scope).colour();
