import { describe, expect, it, vi } from 'vitest';
import { CoreReporter } from './CoreReporter';
import type { ResultAdapter } from './ResultAdapter';
import { parseError } from './utils/errorParser';

describe('@lytics/playwright-reporter', () => {
  describe('CoreReporter', () => {
    it('should create a CoreReporter instance', () => {
      const mockAdapter: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };

      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      expect(reporter).toBeInstanceOf(CoreReporter);
    });

    it('should accept environment enricher', () => {
      const mockAdapter: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };

      const enricher = () => ({ env: 'test', version: '1.0.0' });

      const reporter = new CoreReporter({
        adapters: [mockAdapter],
        environmentEnricher: enricher,
      });

      expect(reporter).toBeInstanceOf(CoreReporter);
    });
  });

  describe('parseError', () => {
    it('should return null for null input', () => {
      const result = parseError(null);
      expect(result).toBeNull();
    });

    it('should return null for undefined input', () => {
      const result = parseError(undefined);
      expect(result).toBeNull();
    });

    it('should return null for falsy input', () => {
      expect(parseError(false)).toBeNull();
      expect(parseError(0)).toBeNull();
      expect(parseError('')).toBeNull();
    });

    it('should parse basic error with message', () => {
      const error = {
        message: 'Error: Test failed',
        location: {
          file: '/path/to/test.ts',
          line: 10,
          column: 5,
        },
      };

      const result = parseError(error);

      expect(result).toBeDefined();
      expect(result?.message).toBe('Test failed');
      expect(result?.location.file).toBe('/path/to/test.ts');
      expect(result?.location.line).toBe(10);
      expect(result?.location.column).toBe(5);
    });

    it('should handle error without message', () => {
      const error = {
        location: {
          file: '/path/to/test.ts',
          line: 10,
          column: 5,
        },
      };

      const result = parseError(error);

      expect(result).toBeDefined();
      expect(result?.message).toBe('');
      expect(result?.location.file).toBe('/path/to/test.ts');
    });

    it('should handle error without location', () => {
      const error = {
        message: 'Error: Test failed',
      };

      const result = parseError(error);

      expect(result).toBeDefined();
      expect(result?.message).toBe('Test failed');
      expect(result?.location.file).toBe('');
      expect(result?.location.line).toBe(0);
      expect(result?.location.column).toBe(0);
    });

    it('should strip ANSI codes from message', () => {
      const error = {
        message: '\x1B[31mError: Test failed\x1B[0m',
      };

      const result = parseError(error);

      expect(result?.message).toBe('Test failed');
      expect(result?.message).not.toContain('\x1B');
    });

    it('should extract expected and received values', () => {
      const error = {
        message: 'Expected: "success"\nReceived: "failure"',
      };

      const result = parseError(error);

      expect(result?.expected).toBe('"success"');
      expect(result?.actual).toBe('"failure"');
    });

    it('should extract expected and received with multiline message', () => {
      const error = {
        message: 'Some context\nExpected: true\nMore context\nReceived: false\nEnd',
      };

      const result = parseError(error);

      expect(result?.expected).toBe('true');
      expect(result?.actual).toBe('false');
    });

    it('should extract matcher from Expect pattern', () => {
      const error = {
        message: 'Expect "toHaveText" to be called',
      };

      const result = parseError(error);

      expect(result?.matcher).toBe('toHaveText');
    });

    it('should handle waitFor operations with waiting for pattern', () => {
      // The code checks for "waitFor" but regex matches "waiting for"
      // This tests the actual behavior - message needs both "waitFor" and "waiting for"
      const error = {
        message: 'waitFor: waiting for locator("button") to be visible\n',
      };

      const result = parseError(error);

      expect(result?.matcher).toBe('waitFor');
      expect(result?.locator).toBe('locator("button")');
      expect(result?.expected).toBe('visible');
      expect(result?.actual).toBe('timeout');
    });

    it('should extract locator from Locator: pattern', () => {
      const error = {
        message: 'Locator: locator("button")\nExpected: visible',
      };

      const result = parseError(error);

      expect(result?.locator).toBe('locator("button")');
    });

    it('should process snippet with ANSI codes', () => {
      const error = {
        message: 'Error: Test failed',
        snippet:
          '\x1B[32m  expect(page.locator("button")).toBeVisible();\x1B[0m\n\x1B[31m  ^\x1B[0m\n\n  Expected: visible',
      };

      const result = parseError(error);

      expect(result?.snippet).toHaveLength(3); // Empty line filtered out
      expect(result?.snippet[0]).not.toContain('\x1B');
      expect(result?.snippet[0]).toBe('  expect(page.locator("button")).toBeVisible();');
    });

    it('should handle snippet without ANSI codes', () => {
      const error = {
        message: 'Error: Test failed',
        snippet: '  expect(page.locator("button")).toBeVisible();\n  ^',
      };

      const result = parseError(error);

      expect(result?.snippet).toEqual(['  expect(page.locator("button")).toBeVisible();', '  ^']);
    });

    it('should handle empty snippet', () => {
      const error = {
        message: 'Error: Test failed',
        snippet: '',
      };

      const result = parseError(error);

      expect(result?.snippet).toEqual([]);
    });

    it('should handle snippet with only whitespace lines', () => {
      const error = {
        message: 'Error: Test failed',
        snippet: '   \n\t\t\n  \n  ',
      };

      const result = parseError(error);

      expect(result?.snippet).toEqual([]);
    });

    it('should handle message with multiple Error: prefixes', () => {
      const error = {
        message: 'Error: First error\n\nError: Second error',
      };

      const result = parseError(error);

      // Should only take the first part before \n\n
      expect(result?.message).toBe('First error');
    });

    it('should handle complex error with all fields', () => {
      const error = {
        message:
          'Expect "toHaveText"\nLocator: locator("button")\nExpected: "Click me"\nReceived: "Submit"',
        location: {
          file: '/path/to/test.ts',
          line: 42,
          column: 10,
        },
        snippet: '  await expect(page.locator("button")).toHaveText("Click me");\n  ^',
      };

      const result = parseError(error);

      expect(result?.matcher).toBe('toHaveText');
      expect(result?.locator).toBe('locator("button")');
      expect(result?.expected).toBe('"Click me"');
      expect(result?.actual).toBe('"Submit"');
      expect(result?.location.file).toBe('/path/to/test.ts');
      expect(result?.location.line).toBe(42);
      expect(result?.location.column).toBe(10);
      expect(result?.snippet).toHaveLength(2);
    });

    it('should default matcher to unknown when no pattern matches', () => {
      const error = {
        message: 'Some generic error message',
      };

      const result = parseError(error);

      expect(result?.matcher).toBe('unknown');
      expect(result?.expected).toBe('');
      expect(result?.actual).toBe('');
      expect(result?.locator).toBe('');
    });
  });
});
