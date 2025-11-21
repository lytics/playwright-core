/**
 * @lytics/playwright-adapters
 *
 * Generic storage adapters for Playwright reporter.
 *
 * ## Adapters
 *
 * - **FilesystemAdapter** - Write test results to JSON files
 * - **SlackAdapter** - Send test summaries to Slack channels
 *
 * @example
 * ```typescript
 * import { CoreReporter } from '@lytics/playwright-reporter';
 * import { FilesystemAdapter } from '@lytics/playwright-adapters/filesystem';
 * import { SlackAdapter } from '@lytics/playwright-adapters/slack';
 *
 * const reporter = new CoreReporter({
 *   adapters: [
 *     new FilesystemAdapter({ outputDir: './test-results' }),
 *     new SlackAdapter({ webhookUrl: process.env.SLACK_WEBHOOK_URL })
 *   ]
 * });
 * ```
 *
 * @packageDocumentation
 */

export type { FilesystemAdapterConfig } from './filesystem';
// Re-export adapters
export { FilesystemAdapter } from './filesystem';
export type { SlackAdapterConfig } from './slack';
export { SlackAdapter } from './slack';
