import { describe, expect, it } from 'vitest';
import { FilesystemAdapter } from './index';

describe('@lytics/playwright-adapters', () => {
  it('should export FilesystemAdapter', () => {
    expect(FilesystemAdapter).toBeDefined();
    expect(typeof FilesystemAdapter).toBe('function');
  });
});
