import { describe, expect, it } from 'vite-plus/test';
import { codeOf, globalReads, isMangled, isMapFile, linksMap } from './bundle-guards.mjs';

const PAGE = ['document', 'window', 'navigator'];

const READABLE = `
var isRecord = (value) => typeof value === "object" && value !== null;
var isString = (value) => typeof value === "string";
var isNumber = (value) => typeof value === "number";
var isBoolean = (value) => typeof value === "boolean";
var isDate = (value) => value instanceof Date;
var oneOf = (...values) => (value) => values.some((entry) => entry === value);
var optional = (guard) => (value) => value === void 0 || guard(value);
var anyOf = (...guards) => (value) => guards.some((guard) => guard(value));
var nullable = (guard) => (value) => value === null || guard(value);
var listOf = (guard) => (value) => Array.isArray(value) && value.every(guard);
var x = 0;
var y = 0;
export { isRecord, isString, isNumber, isBoolean, isDate, oneOf, optional, anyOf, nullable, listOf, x, y };
`;

const MANGLED = `
var e = (e) => !0, t = (e) => typeof e == "object" && !!e;
var n = (e) => typeof e == "string";
var r = (e) => typeof e == "number";
var i = (e) => typeof e == "boolean";
var a = (e) => e instanceof Date;
var o = (...e) => (t) => e.some((e) => e === t);
var s = (e) => (t) => t === void 0 || e(t);
var c = (...e) => (t) => e.some((e) => e(t));
var l = (e) => (t) => t === null || e(t);
var u = (e) => (t) => Array.isArray(t) && t.every(e);
var d = 0;
var f = 0;
export { e as isUnknown, t as isRecord, n as isString };
`;

describe('bundle guards', () => {
  it('reports a page global that the code reads', () => {
    expect(globalReads('export const width = () => window.innerWidth;', PAGE)).toHaveLength(1);

    expect(globalReads('export const has = typeof document !== "undefined";', PAGE)).toHaveLength(
      1,
    );

    expect(globalReads('export const agent = globalThis.navigator.userAgent;', PAGE)).toHaveLength(
      1,
    );
  });

  it('names the line of the read', () => {
    const [finding = ''] = globalReads('const a = 1;\nexport const b = document.title + a;', PAGE);

    expect(finding.startsWith('2: ')).toBe(true);
  });

  it('leaves a local binding with the name of a page global alone', () => {
    const source = `
      export const widest = (windows) =>
        windows.reduce((best, window) => (window.to > best.to ? window : best));
      export const titleOf = ({ document }) => document.title;
      export const read = (state) => state.window.from + state.document.size;
    `;

    expect(globalReads(source, PAGE)).toEqual([]);
  });

  it('reports only the names it is given', () => {
    expect(globalReads('export const node = Node.ELEMENT_NODE;', PAGE)).toEqual([]);

    expect(globalReads('export const node = Node.ELEMENT_NODE;', [...PAGE, 'Node'])).toHaveLength(
      1,
    );
  });

  it('fails loudly on code it cannot parse', () => {
    expect(globalReads('export const = ;', PAGE)).toHaveLength(1);
  });

  it('drops the module marks of the bundler before a text check', () => {
    const source = '//#region src/commands/replace-document.ts\nconst a = 1;\n//#endregion\n';

    expect(codeOf(source)).toBe('\nconst a = 1;\n\n');
  });

  it('tells a source map and a link to one', () => {
    expect(isMapFile('index.js.map')).toBe(true);
    expect(isMapFile('table/index.d.ts.map')).toBe(true);
    expect(isMapFile('roadmap.js')).toBe(false);
    expect(linksMap('export {};\n//# sourceMappingURL=index.js.map\n')).toBe(true);
    expect(linksMap('.a{color:red}\n/*# sourceMappingURL=styles.css.map */')).toBe(true);
    expect(linksMap('export const hint = "sourceMappingURL";')).toBe(false);
  });

  it('tells mangled code from readable code', () => {
    expect(isMangled(MANGLED)).toBe(true);
    expect(isMangled(READABLE)).toBe(false);
    expect(isMangled('var a = 1, b = 2;')).toBe(false);
  });
});
