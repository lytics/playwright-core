import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { CoreTestResult, CoreTestRun, ResultAdapter } from '@lytics/playwright-reporter';

/**
 * Configuration for FilesystemAdapter
 */
export interface FilesystemAdapterConfig {
  /** Directory to write test results to */
  outputDir: string;
  /** Whether to pretty-print JSON (default: true) */
  pretty?: boolean;
}

/**
 * Filesystem adapter that writes test results to JSON files.
 *
 * Useful for local development, debugging, and CI artifact collection.
 * Creates a directory structure with individual test results and run summaries.
 *
 * @example
 * ```typescript
 * import { FilesystemAdapter } from '@lytics/playwright-adapters/filesystem';
 *
 * const adapter = new FilesystemAdapter({
 *   outputDir: './test-results',
 *   pretty: true
 * });
 * ```
 */
export class FilesystemAdapter implements ResultAdapter {
  private config: Required<FilesystemAdapterConfig>;
  private outputDir: string;

  constructor(config: FilesystemAdapterConfig) {
    if (!config.outputDir) {
      throw new Error('FilesystemAdapter: outputDir is required');
    }

    this.config = {
      pretty: true,
      ...config,
    };
    this.outputDir = config.outputDir;
  }

  async initialize(): Promise<void> {
    try {
      await mkdir(this.outputDir, { recursive: true });
    } catch (error) {
      throw new Error(
        `FilesystemAdapter: Failed to create output directory "${this.outputDir}": ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async writeTestResult(result: CoreTestResult): Promise<void> {
    try {
      const fileName = `${result.testCaseId}-${result.timestamp.toISOString().replace(/:/g, '-')}.json`;
      const filePath = join(this.outputDir, 'test-results', fileName);

      // Ensure directory exists
      await mkdir(dirname(filePath), { recursive: true });

      // Convert Date objects to ISO strings for JSON serialization
      const serializableResult = {
        ...result,
        timestamp: result.timestamp.toISOString(),
      };

      const content = this.config.pretty
        ? JSON.stringify(serializableResult, null, 2)
        : JSON.stringify(serializableResult);

      await writeFile(filePath, content, 'utf-8');
    } catch (error) {
      console.error('[FilesystemAdapter] Failed to write test result:', error);
      // Don't throw - allow other adapters to continue
    }
  }

  async writeTestRun(run: CoreTestRun): Promise<void> {
    try {
      const fileName = `test-run-${run.runId}-${run.timestamp.toISOString().replace(/:/g, '-')}.json`;
      const filePath = join(this.outputDir, 'test-runs', fileName);

      // Ensure directory exists
      await mkdir(dirname(filePath), { recursive: true });

      // Convert Date objects to ISO strings for JSON serialization
      const serializableRun = {
        ...run,
        timestamp: run.timestamp.toISOString(),
      };

      const content = this.config.pretty
        ? JSON.stringify(serializableRun, null, 2)
        : JSON.stringify(serializableRun);

      await writeFile(filePath, content, 'utf-8');

      // Also write a "latest" symlink/file for easy access
      const latestPath = join(this.outputDir, 'test-runs', 'latest.json');
      await writeFile(latestPath, content, 'utf-8');
    } catch (error) {
      console.error('[FilesystemAdapter] Failed to write test run:', error);
      // Don't throw - allow other adapters to continue
    }
  }

  async close(): Promise<void> {
    // No cleanup needed for filesystem adapter
  }
}
