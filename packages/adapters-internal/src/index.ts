/**
 * @lytics/playwright-adapters-internal
 *
 * Contentstack-specific storage adapters for Playwright reporter.
 *
 * ## Adapters
 *
 * - **FirestoreAdapter** - Write test results to Google Cloud Firestore
 *
 * @example
 * ```typescript
 * import { CoreReporter } from '@lytics/playwright-reporter';
 * import { FirestoreAdapter } from '@lytics/playwright-adapters-internal/firestore';
 *
 * const reporter = new CoreReporter({
 *   adapters: [
 *     new FirestoreAdapter({
 *       projectId: 'my-gcp-project',
 *       credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
 *     })
 *   ]
 * });
 * ```
 *
 * @packageDocumentation
 */

export type { FirestoreAdapterConfig } from './firestore';
export { FirestoreAdapter } from './firestore';
