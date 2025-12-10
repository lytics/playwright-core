/**
 * @lytics/playwright-reporter
 *
 * Adapter-based Playwright reporter with pluggable storage backends.
 *
 * ## Usage
 *
 * Playwright reporters must be specified as file paths. Create a reporter file:
 *
 * ```typescript
 * // reporter.ts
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
 *
 * export default CustomReporter;
 * ```
 *
 * Then reference it in your config:
 *
 * ```typescript
 * // playwright.config.ts
 * export default {
 *   reporter: [['list'], ['./reporter.ts']]
 * };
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
