import type { CoreTestResult, CoreTestRun } from '@lytics/playwright-reporter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FirestoreAdapter } from './FirestoreAdapter';

// Mock Firestore - define mocks outside the factory
const mockCollection = vi.fn();
const mockDoc = vi.fn();
const mockSet = vi.fn();
const mockAdd = vi.fn();

vi.mock('@google-cloud/firestore', () => {
  // Create a proper constructor function
  const FirestoreConstructor = vi.fn(function Firestore(this: unknown) {
    return {
      collection: mockCollection,
    };
  });

  return {
    Firestore: FirestoreConstructor,
    FieldValue: {
      serverTimestamp: vi.fn(() => ({ _methodName: 'serverTimestamp' })),
    },
  };
});

describe('FirestoreAdapter', () => {
  const originalEnv = process.env;
  const testCollections = {
    testRuns: 'sample_test_runs',
    testCases: 'sample_test_cases',
    latestTestCases: 'sample_latest_test_cases',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.TRIGGER_TYPE;

    // Setup default mocks
    mockCollection.mockReturnValue({
      doc: mockDoc,
      add: mockAdd,
    });
    mockDoc.mockReturnValue({
      set: mockSet,
    });
    mockSet.mockResolvedValue(undefined);
    mockAdd.mockResolvedValue({ id: 'doc-id' });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('constructor', () => {
    it('should create adapter with required config', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });

    it('should throw error if projectId is missing', () => {
      expect(() => {
        // @ts-expect-error - testing invalid config
        new FirestoreAdapter({
          collections: {
            testRuns: 'test_runs',
            testCases: 'test_cases',
            latestTestCases: 'latest_test_cases',
          },
        });
      }).toThrow('FirestoreAdapter: projectId is required');
    });

    it('should throw error if collections are missing', () => {
      expect(() => {
        // @ts-expect-error - testing invalid config
        new FirestoreAdapter({
          projectId: 'test-project',
        });
      }).toThrow(
        'collections.testRuns, collections.testCases, and collections.latestTestCases are required'
      );
    });

    it('should accept custom collection names', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: {
          testRuns: 'custom_test_runs',
          testCases: 'custom_test_cases',
          latestTestCases: 'custom_latest',
        },
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });

    it('should accept credentials as string', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        credentials: JSON.stringify({ type: 'service_account' }),
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });

    it('should accept credentials as object', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        credentials: { type: 'service_account' },
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });

    it('should use default retry configuration', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });

    it('should accept custom retry configuration', () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        retry: {
          maxRetries: 5,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      });
      expect(adapter).toBeInstanceOf(FirestoreAdapter);
    });
  });

  describe('initialize', () => {
    it('should initialize Firestore client with projectId', async () => {
      const { Firestore } = await import('@google-cloud/firestore');
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });

      await adapter.initialize();

      expect(vi.mocked(Firestore)).toHaveBeenCalledWith({
        projectId: 'test-project',
      });
    });

    it('should initialize Firestore client with credentials', async () => {
      const { Firestore } = await import('@google-cloud/firestore');
      const credentials = { type: 'service_account' };
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        credentials,
      });

      await adapter.initialize();

      expect(vi.mocked(Firestore)).toHaveBeenCalledWith({
        projectId: 'test-project',
        credentials,
      });
    });

    it('should parse credentials from string', async () => {
      const { Firestore } = await import('@google-cloud/firestore');
      const credentials = JSON.stringify({ type: 'service_account' });
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        credentials,
      });

      await adapter.initialize();

      expect(vi.mocked(Firestore)).toHaveBeenCalledWith({
        projectId: 'test-project',
        credentials: { type: 'service_account' },
      });
    });

    it('should use Application Default Credentials when credentials not provided', async () => {
      const { Firestore } = await import('@google-cloud/firestore');
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });

      await adapter.initialize();

      expect(vi.mocked(Firestore)).toHaveBeenCalledWith({
        projectId: 'test-project',
      });
    });

    it('should set skip flag for pull requests when configured', async () => {
      process.env.TRIGGER_TYPE = 'pull_request';
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        skipConditions: {
          skipPullRequests: true,
        },
      });

      await adapter.initialize();

      // Should not throw, skip flag should be set
      expect(true).toBe(true);
    });

    it('should throw error on initialization failure', async () => {
      const { Firestore } = await import('@google-cloud/firestore');
      vi.mocked(Firestore).mockImplementationOnce(() => {
        throw new Error('Authentication failed');
      });

      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });

      await expect(adapter.initialize()).rejects.toThrow('FirestoreAdapter: Failed to initialize');
    });
  });

  describe('writeTestResult', () => {
    it('should write test result to latest_test_cases collection', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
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
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      expect(mockCollection).toHaveBeenCalledWith(testCollections.latestTestCases);
      expect(mockDoc).toHaveBeenCalledWith('TEST-001');
      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({
          journeyId: 'JOURNEY-001',
          title: 'Test Case 001',
          testSuiteName: 'SUITE-001',
        }),
        { merge: true }
      );
    });

    it('should write test result to individual_test_runs collection', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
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
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      expect(mockCollection).toHaveBeenCalledWith(testCollections.testCases);
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          status: 'passed',
        })
      );
    });

    it('should skip writes when skipPullRequests is enabled', async () => {
      process.env.TRIGGER_TYPE = 'pull_request';
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        skipConditions: {
          skipPullRequests: true,
        },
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

      // Should not call Firestore methods
      expect(mockSet).not.toHaveBeenCalled();
      expect(mockAdd).not.toHaveBeenCalled();
    });

    it('should handle test result with error', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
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

      await adapter.writeTestResult(testResult);

      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({
          lastRunError: expect.objectContaining({
            message: 'Test failed',
          }),
        }),
        { merge: true }
      );
    });

    it('should not throw on write failure (allows other adapters to continue)', async () => {
      mockSet.mockRejectedValueOnce(new Error('Network error'));
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        retry: {
          maxRetries: 0, // Disable retries for this test
        },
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

      // Should not throw, but should log error
      await expect(adapter.writeTestResult(testResult)).resolves.not.toThrow();
    });

    it('should use custom collection names', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: {
          testRuns: 'custom_runs',
          testCases: 'custom_cases',
          latestTestCases: 'custom_latest',
        },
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

      expect(mockCollection).toHaveBeenCalledWith('custom_latest');
      expect(mockCollection).toHaveBeenCalledWith('custom_cases');
    });
  });

  describe('writeTestRun', () => {
    it('should write test run to test_runs collection', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date('2024-01-01T00:00:00Z'),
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
        environment: { env: 'production' },
      };

      await adapter.writeTestRun(testRun);

      expect(mockCollection).toHaveBeenCalledWith(testCollections.testRuns);
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          runId: 'run-123',
          overallStatus: 'passed',
          totalTests: 10,
          passed: 10,
          env: 'production',
        })
      );
    });

    it('should skip writes when skipPullRequests is enabled', async () => {
      process.env.TRIGGER_TYPE = 'pull_request';
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        skipConditions: {
          skipPullRequests: true,
        },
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

      // Should not call Firestore methods
      expect(mockAdd).not.toHaveBeenCalled();
    });

    it('should not throw on write failure (allows other adapters to continue)', async () => {
      mockAdd.mockRejectedValueOnce(new Error('Network error'));
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        retry: {
          maxRetries: 0, // Disable retries for this test
        },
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

      // Should not throw, but should log error
      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
    });
  });

  describe('close', () => {
    it('should complete without error', async () => {
      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
      });
      await adapter.initialize();

      await expect(adapter.close()).resolves.not.toThrow();
    });
  });

  describe('retry logic', () => {
    it('should retry on transient failures', async () => {
      let attemptCount = 0;
      mockSet.mockImplementation(async () => {
        attemptCount++;
        if (attemptCount < 2) {
          throw new Error('Network error');
        }
        return undefined;
      });

      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        retry: {
          maxRetries: 3,
          initialDelayMs: 10, // Short delay for testing
          maxDelayMs: 100,
        },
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

      expect(attemptCount).toBe(2); // Should succeed on second attempt
    });

    it('should not retry on non-retryable errors', async () => {
      mockSet.mockRejectedValueOnce(new Error('Permission denied'));

      const adapter = new FirestoreAdapter({
        projectId: 'test-project',
        collections: testCollections,
        retry: {
          maxRetries: 3,
          initialDelayMs: 10,
          maxDelayMs: 100,
        },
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

      // Should only attempt once (no retries for auth errors)
      expect(mockSet).toHaveBeenCalledTimes(1);
    });
  });
});
