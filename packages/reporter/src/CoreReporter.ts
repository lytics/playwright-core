import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import type { ResultAdapter } from './ResultAdapter';
import type { CoreTestResult, CoreTestRun, TestAnnotations } from './types';
import { parseError } from './utils/errorParser';

/**
 * Configuration for the CoreReporter.
 */
export interface CoreReporterConfig {
  /** Array of adapters to write results to */
  adapters: ResultAdapter[];
  /** Optional function to enrich environment data */
  environmentEnricher?: () => Record<string, unknown>;
}

/**
 * Type guard for fail status
 */
const isFailStatus = (status: string): status is 'failed' | 'timedOut' =>
  status === 'failed' || status === 'timedOut';

/**
 * Core Playwright reporter that orchestrates multiple result adapters.
 *
 * This reporter collects test execution data and writes it to configured
 * storage backends via the adapter pattern. It validates required annotations,
 * tracks unique tests, and generates aggregate statistics.
 *
 * @example
 * ```typescript
 * // reporter.ts - Create a file that extends CoreReporter
 * import { CoreReporter } from '@lytics/playwright-reporter';
 * import { FilesystemAdapter } from '@lytics/playwright-adapters/filesystem';
 *
 * class CustomReporter extends CoreReporter {
 *   constructor() {
 *     super({
 *       adapters: [new FilesystemAdapter({ outputDir: './test-results' })]
 *     });
 *   }
 * }
 * export default CustomReporter;
 *
 * // playwright.config.ts - Reference the reporter file by path
 * export default {
 *   reporter: [['list'], ['./reporter.ts']]
 * };
 * ```
 */
export class CoreReporter implements Reporter {
  // Suite-level aggregates
  private tests: TestCase[] = [];
  private uniqueTests: Map<string, TestCase> = new Map();
  private uniquePassedTests: Map<string, TestCase> = new Map();
  private uniqueFailedTests: Map<string, TestCase> = new Map();
  private uniqueSkippedTests: Map<string, TestCase> = new Map();

  constructor(private readonly config: CoreReporterConfig) {}

  async onBegin(): Promise<void> {
    // Initialize all adapters in parallel
    await Promise.allSettled(
      this.config.adapters.map((adapter) =>
        adapter.initialize().catch((err) => {
          console.error('[CoreReporter] Adapter initialization failed:', err);
        })
      )
    );
  }

  onTestBegin(test: TestCase): void {
    this.tests.push(test);
  }

  async onTestEnd(test: TestCase, result: TestResult): Promise<void> {
    // Get testCaseId for unique tracking
    const testCaseIdAnnotation = test.annotations.find((a) => a.type === 'testCaseId');
    const testCaseId = testCaseIdAnnotation?.description;

    // Track unique tests (only the latest execution of each test)
    if (testCaseId) {
      this.uniqueTests.set(testCaseId, test);

      if (result.status === 'passed') {
        this.uniquePassedTests.set(testCaseId, test);
        this.uniqueFailedTests.delete(testCaseId);
        this.uniqueSkippedTests.delete(testCaseId);
      } else if (isFailStatus(result.status)) {
        this.uniqueFailedTests.set(testCaseId, test);
        this.uniquePassedTests.delete(testCaseId);
        this.uniqueSkippedTests.delete(testCaseId);
      } else if (result.status === 'skipped') {
        this.uniqueSkippedTests.set(testCaseId, test);
        this.uniquePassedTests.delete(testCaseId);
        this.uniqueFailedTests.delete(testCaseId);
      }
    }

    // Get annotations
    const journeyIdAnnotation = test.annotations.find((a) => a.type === 'journeyId');
    const testSuiteNameAnnotation = test.annotations.find((a) => a.type === 'testSuiteName');

    // Validate required annotations
    if (!testCaseIdAnnotation || !journeyIdAnnotation) {
      console.warn(
        `[CoreReporter] Test "${test.title}" is missing 'testCaseId' or 'journeyId' annotation. Skipping result write.`
      );
      return;
    }

    const journeyId = journeyIdAnnotation.description;
    const testSuiteName = testSuiteNameAnnotation?.description || '';

    if (!testCaseId || !journeyId) {
      console.warn(
        `[CoreReporter] Test "${test.title}" has empty 'testCaseId' or 'journeyId'. Skipping result write.`
      );
      return;
    }

    // Convert to CoreTestResult
    const coreResult = this.mapTestResult(test, result, {
      testSuiteName,
      journeyId,
      testCaseId,
    });

    // Write to all adapters (non-blocking, errors are logged but not thrown)
    await Promise.allSettled(
      this.config.adapters.map((adapter) =>
        adapter.writeTestResult(coreResult).catch((err) => {
          console.error('[CoreReporter] Adapter writeTestResult failed:', err);
        })
      )
    );
  }

  async onEnd(result: FullResult): Promise<void> {
    // Convert to CoreTestRun
    const coreRun = this.mapTestRun(result);

    // Write to all adapters
    await Promise.allSettled(
      this.config.adapters.map((adapter) =>
        adapter.writeTestRun(coreRun).catch((err) => {
          console.error('[CoreReporter] Adapter writeTestRun failed:', err);
        })
      )
    );

    // Close all adapters
    await Promise.allSettled(this.config.adapters.map((adapter) => adapter.close()));
  }

  /**
   * Maps Playwright TestResult to CoreTestResult
   */
  private mapTestResult(
    test: TestCase,
    result: TestResult,
    annotations: TestAnnotations
  ): CoreTestResult {
    const error =
      isFailStatus(result.status) && result.errors.length > 0
        ? (parseError(result.errors[0]) ?? undefined)
        : undefined;

    return {
      testCaseId: annotations.testCaseId,
      journeyId: annotations.journeyId,
      title: test.title,
      annotations,
      status: result.status,
      projectName: test.parent?.project()?.name || 'unknown',
      durationMs: result.duration,
      error,
      timestamp: new Date(),
      buildId: process.env.GITHUB_RUN_ID || 'local_run',
      reportLink: process.env.ARTIFACT_BASE_URL,
    };
  }

  /**
   * Maps Playwright FullResult to CoreTestRun
   */
  private mapTestRun(result: FullResult): CoreTestRun {
    const uniqueTestCount = this.uniqueTests.size;
    const uniquePassedCount = this.uniquePassedTests.size;
    const uniqueFailedCount = this.uniqueFailedTests.size;
    const uniqueSkippedCount = this.uniqueSkippedTests.size;

    // Calculate durations for unique tests only
    const uniqueTestDurations = Array.from(this.uniqueTests.values()).map((test) => {
      const testResult = test.results[test.results.length - 1];
      return testResult?.duration || 0;
    });

    const flakyTests = Array.from(this.uniqueTests.values()).filter((test) => {
      const lastResult = test.results[test.results.length - 1];
      return lastResult?.status === 'passed' && test.results.length > 1;
    }).length;

    // Explicitly map Playwright FullResult.status to CoreTestRun.overallStatus
    // Playwright uses "timedout" (lowercase) while we use "timedOut" (camelCase)
    const statusMap: Record<string, CoreTestRun['overallStatus']> = {
      passed: 'passed',
      failed: 'failed',
      timedout: 'timedOut',
      skipped: 'skipped',
      interrupted: 'interrupted',
    };
    const overallStatus = statusMap[result.status] ?? 'unknown';

    return {
      runId: process.env.GITHUB_RUN_ID || `local-${Date.now()}`,
      timestamp: new Date(),
      overallStatus,
      totalTests: uniqueTestCount,
      totalExecutions: this.tests.length,
      passed: uniquePassedCount,
      failed: uniqueFailedCount,
      skipped: uniqueSkippedCount,
      durationMs: result.duration || 0,
      passRate: uniqueTestCount > 0 ? uniquePassedCount / uniqueTestCount : 0,
      averageTestDuration: uniqueTestDurations.length
        ? uniqueTestDurations.reduce((a, b) => a + b, 0) / uniqueTestDurations.length
        : 0,
      slowestTestDuration: uniqueTestDurations.length ? Math.max(...uniqueTestDurations) : 0,
      flakyTests,
      environment: this.config.environmentEnricher?.() || {},
    };
  }
}
