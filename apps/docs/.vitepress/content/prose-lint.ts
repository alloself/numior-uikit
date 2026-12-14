import type { ExampleLocale } from '../examples/example.types.ts';

export interface ProseProblem {
  readonly line: number;
  readonly rule: 'sentence' | 'paragraph' | 'phrase' | 'internals' | 'heading';
  readonly text: string;
}

interface Paragraph {
  readonly line: number;
  readonly text: string;
  readonly api: boolean;
}

const MAX_WORDS = 25;
const MAX_SENTENCES = 3;

const BANNED: Readonly<Record<ExampleLocale, readonly string[]>> = {
  ru: [
    'позволяет',
    'позволяют',
    'обратите внимание',
    'важно отметить',
    'мощный',
    'гибкий',
    'бесшовно',
    'в будущем',
    'это не заменяет',
    'данный',
    'данная',
    'данное',
    'данного',
    'является',
    'являются',
    'функционал',
    'функционала',
    'kit',
    'кит',
  ],
  en: [
    'allows you to',
    'please note',
    'it is important to note',
    'powerful',
    'flexible',
    'seamless',
    'seamlessly',
    'in the future',
    'does not replace',
    'leverage',
    'robust',
    'functionality',
  ],
};

const EN_VERBS = new Set([
  'Accept',
  'Add',
  'Ask',
  'Bind',
  'Bring',
  'Build',
  'Call',
  'Check',
  'Choose',
  'Close',
  'Collapse',
  'Compare',
  'Configure',
  'Confirm',
  'Connect',
  'Create',
  'Customize',
  'Declare',
  'Define',
  'Delete',
  'Describe',
  'Disable',
  'Divide',
  'Embed',
  'Enable',
  'Enter',
  'Extend',
  'Fetch',
  'Find',
  'Fit',
  'Follow',
  'Freeze',
  'Get',
  'Give',
  'Handle',
  'Hide',
  'Import',
  'Insert',
  'Install',
  'Keep',
  'Learn',
  'Leave',
  'Let',
  'Limit',
  'Listen',
  'Make',
  'Mark',
  'Mention',
  'Merge',
  'Move',
  'Open',
  'Override',
  'Pass',
  'Pick',
  'Pin',
  'Press',
  'Provide',
  'Put',
  'Register',
  'Relate',
  'Remove',
  'Render',
  'Repeat',
  'Replace',
  'Require',
  'Reset',
  'Resize',
  'Reveal',
  'Run',
  'Save',
  'See',
  'Send',
  'Set',
  'Show',
  'Start',
  'Stop',
  'Store',
  'Stretch',
  'Submit',
  'Take',
  'Tell',
  'Try',
  'Tune',
  'Turn',
  'Use',
  'Validate',
  'Watch',
  'Wrap',
  'Write',
]);

const RU_NOUNS = new Set([
  'Власть',
  'Девять',
  'Десять',
  'Дети',
  'Мать',
  'Нить',
  'Память',
  'Путь',
  'Пути',
  'Пять',
  'Сеть',
  'Сети',
  'Суть',
  'Часть',
  'Честь',
  'Шесть',
]);

const RU_IMPERATIVE_RE = /^[А-ЯЁ][а-яё]+(?:йте|ите|ьте)$/u;
const RU_INFINITIVE_RE = /^[А-ЯЁа-яё][а-яё]+(?:ть|ться|ти|тись|чь|чься)$/u;
const RU_NOUN_ENDING_RE = /(?:ость|асть|ости|асти)$/u;
const HEADING_RE = /^#{2,4}\s+(.+)$/u;

const WORD_CHAR = String.raw`[\p{L}\p{N}-]`;

const phrasePattern = (phrase: string): RegExp =>
  new RegExp(`(?<!${WORD_CHAR})${phrase.replaceAll(' ', String.raw`\s+`)}(?!${WORD_CHAR})`, 'u');

const BANNED_PATTERNS: Readonly<Record<ExampleLocale, readonly (readonly [string, RegExp])[]>> = {
  ru: BANNED.ru.map((phrase) => [phrase, phrasePattern(phrase)] as const),
  en: BANNED.en.map((phrase) => [phrase, phrasePattern(phrase)] as const),
};

const INLINE_CODE_RE = /`[^`]*`/gu;
const INTERNALS_RE = /nui-(?!theme--)[a-z0-9-]+(?:__|--)[a-z0-9_-]+|--_[a-z0-9-]+/;
const SENTENCE_END_RE = /(?<=[.!?…])\s+(?=[A-ZА-ЯЁ«"`([])/u;
const LIST_ITEM_RE = /^(?:[-*]|\d+\.)\s+/;
const WORD_RE = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;

const isSkipped = (line: string): boolean =>
  line.startsWith('#') ||
  line.startsWith('|') ||
  line.startsWith('<') ||
  line.startsWith(':::') ||
  line.startsWith('---');

const stripFrontmatter = (lines: readonly string[]): readonly string[] =>
  lines[0] === '---' ? lines.slice(lines.indexOf('---', 1) + 1) : lines;

const paragraphsOf = (markdown: string): Paragraph[] => {
  const paragraphs: Paragraph[] = [];
  let fenced = false;
  let api = false;
  let current: string[] = [];
  let start = 0;

  const flush = (): void => {
    if (current.length === 0) {
      return;
    }

    paragraphs.push({ line: start, text: current.join(' '), api });
    current = [];
  };

  stripFrontmatter(markdown.split('\n')).forEach((raw, index) => {
    const line = raw.trim();

    if (line.startsWith('```')) {
      fenced = !fenced;
      flush();
      return;
    }
    if (line.startsWith('## ')) {
      api = /^## API\b/.test(line);
    }
    if (fenced || line === '' || isSkipped(line)) {
      flush();
      return;
    }
    if (LIST_ITEM_RE.test(line)) {
      flush();
    }
    if (current.length === 0) {
      start = index + 1;
    }
    current.push(line.replace(LIST_ITEM_RE, ''));
  });

  flush();
  return paragraphs;
};

export const sentencesOf = (text: string): string[] =>
  text
    .split(SENTENCE_END_RE)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== '');

const wordCount = (sentence: string): number => sentence.match(WORD_RE)?.length ?? 0;

const paragraphProblems = (paragraph: Paragraph, locale: ExampleLocale): ProseProblem[] => {
  const problems: ProseProblem[] = [];
  const sentences = sentencesOf(paragraph.text);
  const lower = paragraph.text.replaceAll(INLINE_CODE_RE, '').toLowerCase();

  if (sentences.length > MAX_SENTENCES) {
    problems.push({
      line: paragraph.line,
      rule: 'paragraph',
      text: `${sentences.length} sentences`,
    });
  }
  for (const sentence of sentences.filter((entry) => wordCount(entry) > MAX_WORDS)) {
    problems.push({ line: paragraph.line, rule: 'sentence', text: sentence });
  }
  for (const [phrase, pattern] of BANNED_PATTERNS[locale]) {
    if (!pattern.test(lower)) {
      continue;
    }

    problems.push({ line: paragraph.line, rule: 'phrase', text: phrase });
  }
  const internals = paragraph.api ? null : INTERNALS_RE.exec(paragraph.text);

  if (internals !== null) {
    problems.push({ line: paragraph.line, rule: 'internals', text: internals[0] });
  }
  return problems;
};

const isRuInfinitive = (word: string): boolean =>
  RU_INFINITIVE_RE.test(word) && !RU_NOUN_ENDING_RE.test(word) && !RU_NOUNS.has(word);

const instructs = (title: string, locale: ExampleLocale): boolean => {
  const [first = '', second = ''] = title.split(/\s+/u);

  if (title.endsWith('?')) {
    return false;
  }
  if (locale === 'en') {
    return EN_VERBS.has(first);
  }

  return (
    RU_IMPERATIVE_RE.test(first) ||
    isRuInfinitive(first) ||
    (first === 'Не' && isRuInfinitive(second))
  );
};

const headingProblems = (markdown: string, locale: ExampleLocale): ProseProblem[] => {
  const problems: ProseProblem[] = [];
  let fenced = false;

  markdown.split('\n').forEach((raw, index) => {
    const line = raw.trim();

    if (line.startsWith('```')) {
      fenced = !fenced;
    }

    const title = fenced ? undefined : HEADING_RE.exec(line)?.[1];

    if (title === undefined || !instructs(title, locale)) {
      return;
    }

    problems.push({ line: index + 1, rule: 'heading', text: title });
  });

  return problems;
};

export const lintProse = (markdown: string, locale: ExampleLocale): ProseProblem[] => [
  ...headingProblems(markdown, locale),
  ...paragraphsOf(markdown).flatMap((paragraph) => paragraphProblems(paragraph, locale)),
];
