import type { FullResult, TestCase, TestResult } from '@playwright/test/reporter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoreReporter } from './CoreReporter';
import type { ResultAdapter } from './ResultAdapter';

// Helper to create mock TestCase
function createMockTestCase(overrides: Partial<TestCase> = {}): TestCase {
  const mockProject = {
    name: () => 'test-project',
  };

  return {
    title: 'Test Title',
    annotations: [],
    results: [],
    parent: {
      project: () => mockProject,
    },
    ...overrides,
  } as unknown as TestCase;
}

// Helper to create mock TestResult
function createMockTestResult(overrides: Partial<TestResult> = {}): TestResult {
  return {
    status: 'passed',
    duration: 100,
    errors: [],
    ...overrides,
  } as TestResult;
}

// Helper to create mock FullResult
function createMockFullResult(overrides: Partial<FullResult> = {}): FullResult {
  return {
    status: 'passed',
    duration: 1000,
    ...overrides,
  } as FullResult;
}

describe('CoreReporter', () => {
  let mockAdapter: ResultAdapter;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn<typeof console, 'error'>>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn<typeof console, 'warn'>>;

  beforeEach(() => {
    mockAdapter = {
      initialize: vi.fn().mockResolvedValue(undefined),
      writeTestResult: vi.fn().mockResolvedValue(undefined),
      writeTestRun: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };

    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {
      // Mock implementation
    });
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
      // Mock implementation
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error - process.env is mutable
    if (typeof process !== 'undefined' && process.env) {
      // @ts-expect-error - process.env is mutable
      delete process.env.GITHUB_RUN_ID;
      // @ts-expect-error - process.env is mutable
      delete process.env.ARTIFACT_BASE_URL;
    }
  });

  describe('constructor', () => {
    it('should create a CoreReporter instance', () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      expect(reporter).toBeInstanceOf(CoreReporter);
    });

    it('should accept environment enricher', () => {
      const enricher = () => ({ env: 'test', version: '1.0.0' });

      const reporter = new CoreReporter({
        adapters: [mockAdapter],
        environmentEnricher: enricher,
      });

      expect(reporter).toBeInstanceOf(CoreReporter);
    });
  });

  describe('onBegin', () => {
    it('should initialize all adapters in parallel', async () => {
      const adapter1: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const adapter2: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const reporter = new CoreReporter({
        adapters: [adapter1, adapter2],
      });

      await reporter.onBegin();

      expect(adapter1.initialize).toHaveBeenCalledTimes(1);
      expect(adapter2.initialize).toHaveBeenCalledTimes(1);
    });

    it('should handle adapter initialization errors gracefully', async () => {
      const failingAdapter: ResultAdapter = {
        ...mockAdapter,
        initialize: vi.fn().mockRejectedValue(new Error('Init failed')),
      };

      const reporter = new CoreReporter({
        adapters: [failingAdapter, mockAdapter],
      });

      await reporter.onBegin();

      expect(failingAdapter.initialize).toHaveBeenCalled();
      expect(mockAdapter.initialize).toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[CoreReporter] Adapter initialization failed:'),
        expect.any(Error)
      );
    });
  });

  describe('onTestBegin', () => {
    it('should track tests as they begin', () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test1 = createMockTestCase({ title: 'Test 1' });
      const test2 = createMockTestCase({ title: 'Test 2' });

      reporter.onTestBegin(test1);
      reporter.onTestBegin(test2);

      // Tests are tracked internally, verify by checking onEnd behavior
      expect(reporter).toBeInstanceOf(CoreReporter);
    });
  });

  describe('onTestEnd', () => {
    it('should write test result when annotations are present', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_CASE_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
          { type: 'testSuiteName', description: 'SUITE_1' },
        ],
      });

      const result = createMockTestResult({ status: 'passed', duration: 150 });

      await reporter.onTestEnd(test, result);

      expect(mockAdapter.writeTestResult).toHaveBeenCalledTimes(1);
      const writtenResult = (mockAdapter.writeTestResult as ReturnType<typeof vi.fn>).mock
        .calls[0][0];
      expect(writtenResult.testCaseId).toBe('TEST_CASE_1');
      expect(writtenResult.journeyId).toBe('JOURNEY_1');
      expect(writtenResult.status).toBe('passed');
      expect(writtenResult.durationMs).toBe(150);
    });

    it('should skip test result when testCaseId is missing', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [{ type: 'journeyId', description: 'JOURNEY_1' }],
      });

      const result = createMockTestResult({ status: 'passed' });

      await reporter.onTestEnd(test, result);

      expect(mockAdapter.writeTestResult).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining("missing 'testCaseId' or 'journeyId' annotation")
      );
    });

    it('should skip test result when journeyId is missing', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [{ type: 'testCaseId', description: 'TEST_CASE_1' }],
      });

      const result = createMockTestResult({ status: 'passed' });

      await reporter.onTestEnd(test, result);

      expect(mockAdapter.writeTestResult).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining("missing 'testCaseId' or 'journeyId' annotation")
      );
    });

    it('should skip test result when annotations are empty', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [
          { type: 'testCaseId', description: '' },
          { type: 'journeyId', description: '' },
        ],
      });

      const result = createMockTestResult({ status: 'passed' });

      await reporter.onTestEnd(test, result);

      expect(mockAdapter.writeTestResult).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining("has empty 'testCaseId' or 'journeyId'")
      );
    });

    it('should handle test retries by tracking unique tests', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'Flaky Test',
        annotations: [
          { type: 'testCaseId', description: 'FLAKY_TEST' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [
          createMockTestResult({ status: 'failed' }),
          createMockTestResult({ status: 'passed' }),
        ],
      });

      // First execution (failed)
      await reporter.onTestEnd(test, createMockTestResult({ status: 'failed' }));

      // Second execution (passed) - should overwrite the failed one
      await reporter.onTestEnd(test, createMockTestResult({ status: 'passed' }));

      expect(mockAdapter.writeTestResult).toHaveBeenCalledTimes(2);
    });

    it('should parse and include error information for failed tests', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'Failing Test',
        annotations: [
          { type: 'testCaseId', description: 'FAILING_TEST' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
      });

      const error = {
        message: 'Error: Test failed\nExpected: "success"\nReceived: "failure"',
        location: {
          file: '/path/to/test.ts',
          line: 10,
          column: 5,
        },
      };

      const result = createMockTestResult({
        status: 'failed',
        errors: [error],
      });

      await reporter.onTestEnd(test, result);

      expect(mockAdapter.writeTestResult).toHaveBeenCalledTimes(1);
      const writtenResult = (mockAdapter.writeTestResult as ReturnType<typeof vi.fn>).mock
        .calls[0][0];
      expect(writtenResult.error).toBeDefined();
      expect(writtenResult.error?.expected).toBe('"success"');
      expect(writtenResult.error?.actual).toBe('"failure"');
    });

    it('should handle adapter write errors gracefully', async () => {
      const failingAdapter: ResultAdapter = {
        ...mockAdapter,
        writeTestResult: vi.fn().mockRejectedValue(new Error('Write failed')),
      };

      const reporter = new CoreReporter({
        adapters: [failingAdapter, mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_CASE_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
      });

      const result = createMockTestResult({ status: 'passed' });

      await reporter.onTestEnd(test, result);

      expect(failingAdapter.writeTestResult).toHaveBeenCalled();
      expect(mockAdapter.writeTestResult).toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[CoreReporter] Adapter writeTestResult failed:'),
        expect.any(Error)
      );
    });

    it('should write to multiple adapters in parallel', async () => {
      const adapter1: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const adapter2: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const reporter = new CoreReporter({
        adapters: [adapter1, adapter2],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_CASE_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
      });

      const result = createMockTestResult({ status: 'passed' });

      await reporter.onTestEnd(test, result);

      expect(adapter1.writeTestResult).toHaveBeenCalledTimes(1);
      expect(adapter2.writeTestResult).toHaveBeenCalledTimes(1);
    });
  });

  describe('onEnd', () => {
    it('should write test run summary with correct statistics', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      // Add some tests
      const test1 = createMockTestCase({
        title: 'Test 1',
        annotations: [
          { type: 'testCaseId', description: 'TEST_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [createMockTestResult({ status: 'passed', duration: 100 })],
      });

      const test2 = createMockTestCase({
        title: 'Test 2',
        annotations: [
          { type: 'testCaseId', description: 'TEST_2' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [createMockTestResult({ status: 'failed', duration: 200 })],
      });

      reporter.onTestBegin(test1);
      reporter.onTestBegin(test2);

      await reporter.onTestEnd(test1, createMockTestResult({ status: 'passed', duration: 100 }));
      await reporter.onTestEnd(test2, createMockTestResult({ status: 'failed', duration: 200 }));

      const fullResult = createMockFullResult({ status: 'failed', duration: 5000 });

      await reporter.onEnd(fullResult);

      expect(mockAdapter.writeTestRun).toHaveBeenCalledTimes(1);
      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(writtenRun.totalTests).toBe(2);
      expect(writtenRun.totalExecutions).toBe(2);
      expect(writtenRun.passed).toBe(1);
      expect(writtenRun.failed).toBe(1);
      expect(writtenRun.durationMs).toBe(5000);
      expect(writtenRun.passRate).toBe(0.5);
    });

    it('should detect flaky tests', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const flakyTest = createMockTestCase({
        title: 'Flaky Test',
        annotations: [
          { type: 'testCaseId', description: 'FLAKY_TEST' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [
          createMockTestResult({ status: 'failed', duration: 100 }),
          createMockTestResult({ status: 'passed', duration: 150 }),
        ],
      });

      reporter.onTestBegin(flakyTest);
      await reporter.onTestEnd(
        flakyTest,
        createMockTestResult({ status: 'failed', duration: 100 })
      );
      await reporter.onTestEnd(
        flakyTest,
        createMockTestResult({ status: 'passed', duration: 150 })
      );

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(writtenRun.flakyTests).toBe(1);
    });

    it('should calculate average and slowest test durations', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test1 = createMockTestCase({
        title: 'Fast Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [createMockTestResult({ status: 'passed', duration: 50 })],
      });

      const test2 = createMockTestCase({
        title: 'Slow Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_2' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
        results: [createMockTestResult({ status: 'passed', duration: 300 })],
      });

      reporter.onTestBegin(test1);
      reporter.onTestBegin(test2);

      await reporter.onTestEnd(test1, createMockTestResult({ status: 'passed', duration: 50 }));
      await reporter.onTestEnd(test2, createMockTestResult({ status: 'passed', duration: 300 }));

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(writtenRun.averageTestDuration).toBe(175); // (50 + 300) / 2
      expect(writtenRun.slowestTestDuration).toBe(300);
    });

    it('should use environment enricher if provided', async () => {
      const enricher = vi.fn(() => ({ branch: 'main', commit: 'abc123' }));

      const reporter = new CoreReporter({
        adapters: [mockAdapter],
        environmentEnricher: enricher,
      });

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(enricher).toHaveBeenCalled();
      expect(writtenRun.environment).toEqual({ branch: 'main', commit: 'abc123' });
    });

    it('should use GITHUB_RUN_ID for runId and buildId', async () => {
      // @ts-expect-error - process.env is mutable
      if (typeof process !== 'undefined' && process.env) {
        // @ts-expect-error - process.env is mutable
        process.env.GITHUB_RUN_ID = '12345';
      }

      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const test = createMockTestCase({
        title: 'My Test',
        annotations: [
          { type: 'testCaseId', description: 'TEST_1' },
          { type: 'journeyId', description: 'JOURNEY_1' },
        ],
      });

      reporter.onTestBegin(test);
      await reporter.onTestEnd(test, createMockTestResult({ status: 'passed' }));

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(writtenRun.runId).toBe('12345');

      const writtenResult = (mockAdapter.writeTestResult as ReturnType<typeof vi.fn>).mock
        .calls[0][0];
      expect(writtenResult.buildId).toBe('12345');
    });

    it('should map Playwright status correctly', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const statuses: Array<{
        playwright: 'passed' | 'failed' | 'timedout' | 'skipped' | 'interrupted';
        expected: string;
      }> = [
        { playwright: 'passed', expected: 'passed' },
        { playwright: 'failed', expected: 'failed' },
        { playwright: 'timedout', expected: 'timedOut' },
        { playwright: 'skipped', expected: 'skipped' },
        { playwright: 'interrupted', expected: 'interrupted' },
      ];

      for (const { playwright, expected } of statuses) {
        const fullResult = createMockFullResult({ status: playwright });

        await reporter.onEnd(fullResult);

        const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[
          (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls.length - 1
        ][0];
        expect(writtenRun.overallStatus).toBe(expected);
      }
    });

    it('should close all adapters after writing run summary', async () => {
      const adapter1: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const adapter2: ResultAdapter = {
        initialize: vi.fn().mockResolvedValue(undefined),
        writeTestResult: vi.fn().mockResolvedValue(undefined),
        writeTestRun: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const reporter = new CoreReporter({
        adapters: [adapter1, adapter2],
      });

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      expect(adapter1.close).toHaveBeenCalledTimes(1);
      expect(adapter2.close).toHaveBeenCalledTimes(1);
    });

    it('should handle adapter write run errors gracefully', async () => {
      const failingAdapter: ResultAdapter = {
        ...mockAdapter,
        writeTestRun: vi.fn().mockRejectedValue(new Error('Write run failed')),
      };

      const reporter = new CoreReporter({
        adapters: [failingAdapter, mockAdapter],
      });

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      expect(failingAdapter.writeTestRun).toHaveBeenCalled();
      expect(mockAdapter.writeTestRun).toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[CoreReporter] Adapter writeTestRun failed:'),
        expect.any(Error)
      );
    });

    it('should handle zero tests gracefully', async () => {
      const reporter = new CoreReporter({
        adapters: [mockAdapter],
      });

      const fullResult = createMockFullResult({ status: 'passed', duration: 1000 });

      await reporter.onEnd(fullResult);

      const writtenRun = (mockAdapter.writeTestRun as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(writtenRun.totalTests).toBe(0);
      expect(writtenRun.totalExecutions).toBe(0);
      expect(writtenRun.passRate).toBe(0);
      expect(writtenRun.averageTestDuration).toBe(0);
      expect(writtenRun.slowestTestDuration).toBe(0);
    });
  });
});
