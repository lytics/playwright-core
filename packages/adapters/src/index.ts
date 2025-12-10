/**
 * @lytics/playwright-adapters
 *
 * Generic storage adapters for Playwright reporter.
 *
 * ## Adapters
 *
 * - **FilesystemAdapter** - Write test results to JSON files
 * - **SlackAdapter** - Send test summaries to Slack channels
 * - **FirestoreAdapter** - Write test results to Google Cloud Firestore
 *
 * @example
 * ```typescript
 * // reporter.ts
 * import { CoreReporter } from '@lytics/playwright-reporter';
 * import { FilesystemAdapter } from '@lytics/playwright-adapters/filesystem';
 * import { SlackAdapter } from '@lytics/playwright-adapters/slack';
 * import { FirestoreAdapter } from '@lytics/playwright-adapters/firestore';
 *
 * class CustomReporter extends CoreReporter {
 *   constructor() {
 *     super({
 *       adapters: [
 *         new FilesystemAdapter({ outputDir: './test-results' }),
 *         new SlackAdapter({ webhookUrl: process.env.SLACK_WEBHOOK_URL! }),
 *         new FirestoreAdapter({
 *           projectId: 'my-gcp-project',
 *           collections: {
 *             testRuns: 'test_runs',
 *             testCases: 'test_cases',
 *             latestTestCases: 'latest_test_cases'
 *           }
 *         })
 *       ]
 *     });
 *   }
 * }
 *
 * export default CustomReporter;
 * ```
 *
 * @packageDocumentation
 */

export type { FilesystemAdapterConfig } from './filesystem';
// Re-export adapters
export { FilesystemAdapter } from './filesystem';
export type { FirestoreAdapterConfig } from './firestore';
export { FirestoreAdapter } from './firestore';
export type { SlackAdapterConfig } from './slack';
export { SlackAdapter } from './slack';
