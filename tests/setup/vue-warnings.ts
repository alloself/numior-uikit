import { afterAll, afterEach } from 'vite-plus/test';

const VUE = '[Vue warn]';

const warnings: string[] = [];

const print = console.warn;

console.warn = (...parts: unknown[]): void => {
  const [message] = parts;

  if (typeof message === 'string' && message.startsWith(VUE)) {
    warnings.push(message);
  }

  print(...parts);
};

const failOnWarnings = (moment: string): void => {
  const found = warnings.splice(0);

  if (found.length > 0) {
    throw new Error(`Vue warned ${moment}:\n${found.join('\n')}`);
  }
};

afterEach(() => {
  failOnWarnings('during the test');
});

afterAll(() => {
  failOnWarnings('after the last test');
});
