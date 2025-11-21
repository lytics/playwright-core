import { describe, expect, it } from 'vitest';
import { FilesystemAdapter, FirestoreAdapter, SlackAdapter } from './index';

describe('@lytics/playwright-adapters', () => {
  it('should export FilesystemAdapter', () => {
    expect(FilesystemAdapter).toBeDefined();
    expect(typeof FilesystemAdapter).toBe('function');
  });

  it('should export SlackAdapter', () => {
    expect(SlackAdapter).toBeDefined();
    expect(typeof SlackAdapter).toBe('function');
  });

  it('should export FirestoreAdapter', () => {
    expect(FirestoreAdapter).toBeDefined();
    expect(typeof FirestoreAdapter).toBe('function');
  });
});
