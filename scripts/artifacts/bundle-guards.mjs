import { Linter } from 'eslint';

const REGION_MARK = /^\/\/#(?:end)?region\b.*$/gm;
const MAP_FILE = /\.map$/;
const MAP_LINK = /^\s*(?:\/\/|\/\*)# sourceMappingURL=/m;
const DECLARED_NAME = /\b(?:var|let|const|function)\s+([A-Za-z_$][\w$]*)/g;
const MANGLED_SHARE = 0.5;
const FEW_NAMES = 12;

const linter = new Linter();

export const codeOf = (source) => source.replaceAll(REGION_MARK, '');

export const globalReads = (source, names) =>
  linter
    .verify(source, {
      languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      rules: {
        'no-restricted-globals': ['error', ...names],
        'no-restricted-properties': [
          'error',
          ...names.map((property) => ({ object: 'globalThis', property })),
        ],
      },
    })
    .map(({ line, message }) => `${line}: ${message}`);

export const isMapFile = (name) => MAP_FILE.test(name);

export const linksMap = (source) => MAP_LINK.test(source);

export const isMangled = (source) => {
  const names = Array.from(source.matchAll(DECLARED_NAME), ([, name = '']) => name);

  if (names.length < FEW_NAMES) {
    return false;
  }

  const short = names.reduce((count, name) => (name.length === 1 ? count + 1 : count), 0);

  return short / names.length > MANGLED_SHARE;
};
