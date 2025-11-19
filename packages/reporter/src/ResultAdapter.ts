import type { CoreTestResult, CoreTestRun } from './types';

/**
 * Interface for pluggable result storage backends.
 *
 * Implementations can write test results to different destinations
 * (filesystem, database, cloud storage, etc.).
 *
 * @example
 * ```typescript
 * class MyAdapter implements ResultAdapter {
 *   async initialize() {
 *     // Connect to database, create directories, etc.
 *   }
 *
 *   async writeTestResult(result: CoreTestResult) {
 *     // Write individual test result
 *   }
 *
 *   async writeTestRun(run: CoreTestRun) {
 *     // Write test run summary
 *   }
 *
 *   async close() {
 *     // Cleanup connections
 *   }
 * }
 * ```
 */
export interface ResultAdapter {
  /**
   * Initialize the adapter (e.g., connect to database, create directories).
   *
   * Called once before any test results are written.
   * Use this for any setup work like establishing connections,
   * creating output directories, or validating configuration.
   */
  initialize(): Promise<void>;

  /**
   * Write an individual test result.
   *
   * Called after each test completes.
   * This method should be idempotent if possible.
   *
   * @param result - The test result to write
   */
  writeTestResult(result: CoreTestResult): Promise<void>;

  /**
   * Write a full test run summary.
   *
   * Called once at the end of the test suite.
   * Contains aggregate statistics for the entire run.
   *
   * @param run - The test run summary to write
   */
  writeTestRun(run: CoreTestRun): Promise<void>;

  /**
   * Cleanup and close any connections.
   *
   * Called after all test results have been written.
   * Use this for cleanup like closing database connections,
   * flushing buffers, or uploading final artifacts.
   */
  close(): Promise<void>;
}
