/**
 * @lytics/playwright-reporter
 *
 * Adapter-based Playwright reporter with pluggable storage backends.
 *
 * ## Usage
 *
 * ```typescript
 * import { CoreReporter } from '@lytics/playwright-reporter';
 * import { FilesystemAdapter } from '@lytics/playwright-adapters/filesystem';
 *
 * export default new CoreReporter({
 *   adapters: [
 *     new FilesystemAdapter({ outputDir: './test-results' })
 *   ]
 * });
 * ```
 *
 * @packageDocumentation
 */

export type { CoreReporterConfig } from './CoreReporter';
export { CoreReporter } from './CoreReporter';
export type { ResultAdapter } from './ResultAdapter';
export type {
  CoreTestResult,
  CoreTestRun,
  TestAnnotations,
  TestError,
} from './types';
export { parseError } from './utils/errorParser';
