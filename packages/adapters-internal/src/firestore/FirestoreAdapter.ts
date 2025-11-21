import { FieldValue, Firestore } from '@google-cloud/firestore';
import type { CoreTestResult, CoreTestRun, ResultAdapter } from '@lytics/playwright-reporter';

/**
 * Configuration for the Firestore adapter.
 */
export interface FirestoreAdapterConfig {
  /** GCP project ID */
  projectId: string;
  /** Service account credentials (JSON string or object). If not provided, uses Application Default Credentials */
  credentials?: string | Record<string, unknown>;
  /** Collection names for different data types (required - configure your own schema) */
  collections: {
    /** Collection for test run summaries */
    testRuns: string;
    /** Collection for individual test executions */
    testCases: string;
    /** Collection for latest test case status */
    latestTestCases: string;
  };
  /** Optional conditions to skip writes */
  skipConditions?: {
    /** Skip writes for pull requests (default: false) */
    skipPullRequests?: boolean;
  };
  /** Retry configuration */
  retry?: {
    /** Maximum number of retries (default: 3) */
    maxRetries?: number;
    /** Initial delay in milliseconds (default: 1000) */
    initialDelayMs?: number;
    /** Maximum delay in milliseconds (default: 10000) */
    maxDelayMs?: number;
  };
}

/**
 * Adapter that writes test results to Google Cloud Firestore.
 *
 * Supports writing to multiple collections (configure your own collection names).
 * You must provide collection names that match your Firestore schema.
 *
 * Features:
 * - Automatic retry with exponential backoff for transient failures
 * - GCP authentication via Application Default Credentials or Service Account JSON
 * - Optional skip conditions (e.g., skip PR runs)
 * - Non-blocking error handling (allows other adapters to continue)
 *
 * @example
 * ```typescript
 * import { FirestoreAdapter } from '@lytics/playwright-adapters-internal/firestore';
 *
 * const adapter = new FirestoreAdapter({
 *   projectId: 'my-gcp-project',
 *   credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
 *   collections: {
 *     testRuns: 'your_test_runs_collection',
 *     testCases: 'your_test_cases_collection',
 *     latestTestCases: 'your_latest_test_cases_collection',
 *   },
 * });
 * ```
 */
export class FirestoreAdapter implements ResultAdapter {
  private db: Firestore | null = null;
  private shouldSkipFirestoreWrites = false;
  private config: {
    projectId: string;
    credentials?: string | Record<string, unknown>;
    skipConditions?: FirestoreAdapterConfig['skipConditions'];
    retry: Required<NonNullable<FirestoreAdapterConfig['retry']>>;
  };
  private collections: {
    testRuns: string;
    testCases: string;
    latestTestCases: string;
  };

  constructor(config: FirestoreAdapterConfig) {
    if (!config.projectId) {
      throw new Error('FirestoreAdapter: projectId is required');
    }

    if (
      !config.collections?.testRuns ||
      !config.collections?.testCases ||
      !config.collections?.latestTestCases
    ) {
      throw new Error(
        'FirestoreAdapter: collections.testRuns, collections.testCases, and collections.latestTestCases are required'
      );
    }

    this.collections = {
      testRuns: config.collections.testRuns,
      testCases: config.collections.testCases,
      latestTestCases: config.collections.latestTestCases,
    };

    this.config = {
      projectId: config.projectId,
      credentials: config.credentials,
      skipConditions: config.skipConditions,
      retry: {
        maxRetries: config.retry?.maxRetries ?? 3,
        initialDelayMs: config.retry?.initialDelayMs ?? 1000,
        maxDelayMs: config.retry?.maxDelayMs ?? 10000,
      },
    };
  }

  async initialize(): Promise<void> {
    try {
      // Parse credentials if provided as string
      const credentials = this.config.credentials
        ? typeof this.config.credentials === 'string'
          ? JSON.parse(this.config.credentials)
          : this.config.credentials
        : undefined;

      // Initialize Firestore client
      // If credentials are not provided, Firestore will use Application Default Credentials
      this.db = new Firestore({
        projectId: this.config.projectId,
        ...(credentials && { credentials }),
      });

      // Check if we should skip Firestore writes (e.g., for PRs)
      const triggerType = process.env.TRIGGER_TYPE;
      this.shouldSkipFirestoreWrites =
        this.config.skipConditions?.skipPullRequests === true && triggerType === 'pull_request';

      if (this.shouldSkipFirestoreWrites) {
        console.log('ℹ️ [FirestoreAdapter] Firestore writes disabled for pull request trigger');
      }

      // Test connection by getting a collection reference
      // This will fail fast if authentication is incorrect
      this.db.collection(this.collections.testRuns);

      console.log('✅ [FirestoreAdapter] Firestore client initialized successfully');
    } catch (error) {
      console.error('⚠️ [FirestoreAdapter] Failed to initialize Firestore client:', error);
      throw new Error(
        `FirestoreAdapter: Failed to initialize - ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async writeTestResult(result: CoreTestResult): Promise<void> {
    if (!this.db) {
      console.warn('[FirestoreAdapter] DB not initialized, skipping test result write');
      return;
    }

    if (this.shouldSkipFirestoreWrites) {
      return; // Silently skip for PRs
    }

    try {
      await this.retryOperation(async () => {
        // Write to latest_test_cases collection
        if (!this.db) throw new Error('Database not initialized');
        const latestDoc = this.db
          .collection(this.collections.latestTestCases)
          .doc(result.testCaseId);

        await latestDoc.set(
          {
            journeyId: result.journeyId,
            title: result.title,
            testSuiteName: result.annotations.testSuiteName || '',
            lastRunResult: result.status,
            lastRunTimestamp: FieldValue.serverTimestamp(),
            lastRunDurationMs: result.durationMs,
            lastRunBuildId: result.buildId,
            lastRunReportLink: result.reportLink || null,
            lastRunError: result.error ? this.serializeError(result.error) : null,
            projectName: result.projectName,
            automationStatus: 'done',
          },
          { merge: true }
        );

        // Write to individual_test_runs collection
        if (!this.db) throw new Error('Database not initialized');
        await this.db.collection(this.collections.testCases).add({
          testCaseId: result.testCaseId,
          journeyId: result.journeyId,
          title: result.title,
          status: result.status,
          projectName: result.projectName,
          errorMessage: result.error ? this.serializeError(result.error) : null,
          testSuiteName: result.annotations.testSuiteName || '',
          durationMs: result.durationMs,
          runTimestamp: FieldValue.serverTimestamp(),
          buildId: result.buildId,
          reportLink: result.reportLink || null,
        });

        console.log(`✅ [FirestoreAdapter] Wrote test result: ${result.testCaseId}`);
      });
    } catch (error) {
      console.error(`❌ [FirestoreAdapter] Error writing test result:`, error);
      // Don't throw - allow other adapters to continue
    }
  }

  async writeTestRun(run: CoreTestRun): Promise<void> {
    if (!this.db) {
      console.warn('[FirestoreAdapter] DB not initialized, skipping test run write');
      return;
    }

    if (this.shouldSkipFirestoreWrites) {
      console.log('ℹ️ [FirestoreAdapter] Skipping test run write - triggered by pull request');
      return;
    }

    try {
      await this.retryOperation(async () => {
        if (!this.db) throw new Error('Database not initialized');
        await this.db.collection(this.collections.testRuns).add({
          runId: run.runId,
          timestamp: run.timestamp.toISOString(),
          overallStatus: run.overallStatus,
          totalTests: run.totalTests,
          totalExecutions: run.totalExecutions,
          passed: run.passed,
          failed: run.failed,
          skipped: run.skipped,
          durationMs: run.durationMs,
          passRate: run.passRate,
          averageTestDuration: run.averageTestDuration,
          slowestTestDuration: run.slowestTestDuration,
          flakyTests: run.flakyTests,
          ...run.environment,
        });

        console.log(`✅ [FirestoreAdapter] Wrote test run: ${run.runId}`);
      });
    } catch (error) {
      console.error(`❌ [FirestoreAdapter] Error writing test run:`, error);
      // Don't throw - allow other adapters to continue
    }
  }

  async close(): Promise<void> {
    // Firestore client doesn't require explicit cleanup, but we can set it to null
    if (this.db) {
      // Firestore client handles its own connection cleanup
      this.db = null;
    }
  }

  /**
   * Retry an operation with exponential backoff.
   * Only retries on transient errors (network issues, rate limits, etc.).
   */
  private async retryOperation<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: Error | unknown;
    let delay = this.config.retry.initialDelayMs;

    for (let attempt = 0; attempt <= this.config.retry.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        // Don't retry on certain errors (auth, invalid data, etc.)
        if (this.isNonRetryableError(error)) {
          console.error(`❌ [FirestoreAdapter] Non-retryable error:`, error);
          throw error;
        }

        // If this was the last attempt, throw the error
        if (attempt === this.config.retry.maxRetries) {
          console.error(
            `❌ [FirestoreAdapter] Operation failed after ${attempt + 1} attempts:`,
            error
          );
          throw error;
        }

        // Wait before retrying with exponential backoff
        console.warn(
          `⚠️ [FirestoreAdapter] Operation failed (attempt ${attempt + 1}/${this.config.retry.maxRetries + 1}), retrying in ${delay}ms...`
        );
        await this.sleep(delay);

        // Exponential backoff: double the delay, but cap at maxDelayMs
        delay = Math.min(delay * 2, this.config.retry.maxDelayMs);
      }
    }

    // This should never be reached, but TypeScript needs it
    throw lastError;
  }

  /**
   * Check if an error is non-retryable (e.g., authentication, invalid data).
   */
  private isNonRetryableError(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    const message = error.message.toLowerCase();
    const code = (error as { code?: number }).code;

    // Authentication errors
    if (message.includes('permission denied') || message.includes('unauthorized') || code === 7) {
      return true;
    }

    // Invalid argument errors
    if (message.includes('invalid argument') || code === 3) {
      return true;
    }

    // Not found errors (collection/document doesn't exist is usually a config issue)
    if (message.includes('not found') && code === 5) {
      return true;
    }

    return false;
  }

  /**
   * Sleep for a given number of milliseconds.
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Serialize TestError to a format suitable for Firestore storage.
   */
  private serializeError(error: CoreTestResult['error']): Record<string, unknown> | null {
    if (!error) {
      return null;
    }

    return {
      message: error.message,
      matcher: error.matcher,
      expected: error.expected,
      actual: error.actual,
      locator: error.locator,
      location: error.location,
      snippet: error.snippet,
    };
  }
}
