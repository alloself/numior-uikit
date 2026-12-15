import { describe, expect, it } from 'vite-plus/test';
import { cssString } from '../src/editor/css-string';

describe('cssString', () => {
  it('quotes a placeholder so CSS content prints it as written', () => {
    expect(cssString('Начните писать…')).toBe('"Начните писать…"');
    expect(cssString('Say "hi"')).toBe(String.raw`"Say \"hi\""`);
    expect(cssString(String.raw`C:\notes`)).toBe(String.raw`"C:\\notes"`);
    expect(cssString('Две\nстроки')).toBe(String.raw`"Две\A строки"`);
  });
});
