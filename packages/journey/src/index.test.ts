import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { CoreService, createCoreService } from './index';

// Made for each run, so no key is written in the source.
const apiKey = randomUUID();

describe('CoreService', () => {
  it('should create a CoreService instance', () => {
    const service = new CoreService({ apiKey, debug: false });
    expect(service).toBeInstanceOf(CoreService);
  });

  it('should return the API key', () => {
    const service = new CoreService({ apiKey, debug: false });
    expect(service.getApiKey()).toBe(apiKey);
  });

  it('should create a CoreService via factory function', () => {
    const service = createCoreService({ apiKey, debug: true });
    expect(service).toBeInstanceOf(CoreService);
    expect(service.getApiKey()).toBe(apiKey);
  });
});