import { describe, expect, it } from 'vitest';
import { FirestoreAdapter } from './index';

describe('@lytics/playwright-adapters firestore', () => {
  it('should export FirestoreAdapter', () => {
    expect(FirestoreAdapter).toBeDefined();
    expect(typeof FirestoreAdapter).toBe('function');
  });
});
