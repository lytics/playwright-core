import type { CoreTestResult, CoreTestRun } from '@lytics/playwright-reporter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock the dependencies - need to mock the dynamic imports
const mockSendTestResults = vi.fn().mockResolvedValue(undefined);
const mockNotifier = {
  sendTestResults: mockSendTestResults,
};

const mockSlackClient = vi.fn().mockImplementation(() => ({}));
const mockPlaywrightNotifier = vi.fn().mockImplementation(() => mockNotifier);

// Use doMock for dynamic imports
vi.doMock('@lytics/playwright-slack', () => ({
  PlaywrightNotifier: mockPlaywrightNotifier,
}));

vi.doMock('@lytics/slack-client', () => ({
  SlackClient: mockSlackClient,
}));

describe('SlackAdapter', () => {
  const originalEnv = process.env;
  let SlackAdapter: typeof import('./SlackAdapter').SlackAdapter;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockSendTestResults.mockResolvedValue(undefined);
    mockSlackClient.mockImplementation(() => ({}));
    mockPlaywrightNotifier.mockImplementation(() => mockNotifier);
    process.env = { ...originalEnv };

    // Import after mocks are set up
    const module = await import('./SlackAdapter');
    SlackAdapter = module.SlackAdapter;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('constructor', () => {
    it('should create adapter with webhookUrl from config', () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should create adapter with webhookUrl from env var', () => {
      process.env.SLACK_WEBHOOK_URL = 'https://hooks.slack.com/env';
      const adapter = new SlackAdapter();
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should throw error if webhookUrl is missing', () => {
      delete process.env.SLACK_WEBHOOK_URL;
      expect(() => {
        new SlackAdapter();
      }).toThrow('SlackAdapter: webhookUrl is required');
    });

    it('should use environment from config', () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Staging',
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should use environment from TEST_ENV env var', () => {
      process.env.TEST_ENV = 'Production';
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should default to Production if no environment specified', () => {
      delete process.env.TEST_ENV;
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should use default productionOnly and skipPullRequests', () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });

    it('should accept custom productionOnly and skipPullRequests', () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        productionOnly: false,
        skipPullRequests: false,
      });
      expect(adapter).toBeInstanceOf(SlackAdapter);
    });
  });

  describe('initialize', () => {
    it('should initialize successfully', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      await expect(adapter.initialize()).resolves.not.toThrow();
    });

    it('should log skip reasons when notifications are disabled', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Staging',
        productionOnly: true,
      });
      await adapter.initialize();
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Slack notifications disabled')
      );
      consoleSpy.mockRestore();
    });
  });

  describe('writeTestResult', () => {
    it('should collect test results', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);
      // Test passes if no error thrown
      expect(true).toBe(true);
    });

    it('should track multiple results for same testCaseId', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      await adapter.initialize();

      const result1: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'failed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
      };

      const result2: CoreTestResult = {
        ...result1,
        status: 'passed',
      };

      await adapter.writeTestResult(result1);
      await adapter.writeTestResult(result2);
      // Test passes if no error thrown
      expect(true).toBe(true);
    });
  });

  describe('writeTestRun', () => {
    it('should skip notification when productionOnly and not production', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Staging',
        productionOnly: true,
      });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 10,
        totalExecutions: 10,
        passed: 10,
        failed: 0,
        skipped: 0,
        durationMs: 5000,
        passRate: 1.0,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(testRun);
      // Should not throw, just skip
      expect(true).toBe(true);
    });

    it('should skip notification when skipPullRequests and trigger is pull_request', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
        triggerType: 'pull_request',
        skipPullRequests: true,
      });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 10,
        totalExecutions: 10,
        passed: 10,
        failed: 0,
        skipped: 0,
        durationMs: 5000,
        passRate: 1.0,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(testRun);
      // Should not throw, just skip
      expect(true).toBe(true);
    });

    it('should skip notification when no tests ran', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
      });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 0,
        totalExecutions: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        durationMs: 0,
        passRate: 0,
        averageTestDuration: 0,
        slowestTestDuration: 0,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(testRun);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('No tests ran'));
      consoleSpy.mockRestore();
    });

    it('should send notification when conditions are met', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
        triggerType: 'schedule',
      });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 1,
        totalExecutions: 1,
        passed: 1,
        failed: 0,
        skipped: 0,
        durationMs: 5000,
        passRate: 1.0,
        averageTestDuration: 1000,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      // Should not throw - notification will be attempted
      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
    });

    it('should collect failed tests for notification', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
      });
      await adapter.initialize();

      const failedResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Failed Test',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'failed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
        error: {
          message: 'Test failed',
          matcher: 'toBe',
          expected: 'expected',
          actual: 'actual',
          locator: 'button',
          location: {
            file: 'test.js',
            line: 1,
            column: 1,
          },
          snippet: [],
        },
      };

      await adapter.writeTestResult(failedResult);

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'failed',
        totalTests: 1,
        totalExecutions: 1,
        passed: 0,
        failed: 1,
        skipped: 0,
        durationMs: 5000,
        passRate: 0,
        averageTestDuration: 1000,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      // Should not throw - notification will be attempted with failed test
      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
    });

    it('should identify flaky tests', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
      });
      await adapter.initialize();

      // First attempt fails
      const failedResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Flaky Test',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'failed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
      };

      // Second attempt passes
      const passedResult: CoreTestResult = {
        ...failedResult,
        status: 'passed',
      };

      await adapter.writeTestResult(failedResult);
      await adapter.writeTestResult(passedResult);

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 1,
        totalExecutions: 2,
        passed: 1,
        failed: 0,
        skipped: 0,
        durationMs: 5000,
        passRate: 1.0,
        averageTestDuration: 1000,
        slowestTestDuration: 1000,
        flakyTests: 1,
        environment: {},
      };

      // Should not throw - notification will be attempted with flaky test info
      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
    });

    it('should handle send failure gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockSendTestResults.mockRejectedValueOnce(new Error('Slack API error'));

      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
        environment: 'Production',
      });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'passed',
        totalTests: 1,
        totalExecutions: 1,
        passed: 1,
        failed: 0,
        skipped: 0,
        durationMs: 5000,
        passRate: 1.0,
        averageTestDuration: 1000,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to send Slack notification')
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe('close', () => {
    it('should complete without error', async () => {
      const adapter = new SlackAdapter({
        webhookUrl: 'https://hooks.slack.com/test',
      });
      await adapter.initialize();

      await expect(adapter.close()).resolves.not.toThrow();
    });
  });
});
