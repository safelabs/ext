import { beforeAll } from 'vitest';

beforeAll(() => {
  if (typeof CSS === 'undefined' || !CSS.escape) {
    Object.defineProperty(globalThis, 'CSS', {
      value: {
        escape: (value: string) => value.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1'),
      },
      configurable: true,
    });
  }
});
