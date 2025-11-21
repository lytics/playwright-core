# @lytics/playwright-adapters-internal

Contentstack-specific storage adapters for the Playwright reporter framework.

> **Note:** This package is designed for Contentstack's internal use. While it's published publicly, it requires you to configure your own Firestore schema and collection names. The implementation details are generic, but you'll need to adapt it to your own infrastructure.

## Installation

```bash
npm install @lytics/playwright-adapters-internal
# or
pnpm add @lytics/playwright-adapters-internal
```

## Adapters

### FirestoreAdapter

Writes test results to Google Cloud Firestore. Supports automatic retry with exponential backoff for transient failures.

**Features:**
- Writes to three configurable Firestore collections (you define the collection names)
- Automatic retry with exponential backoff for transient failures
- GCP authentication via Application Default Credentials (ADC) or Service Account JSON
- Optional skip conditions (e.g., skip PR runs)
- Non-blocking error handling (allows other adapters to continue)
- Schema-agnostic (you configure your own collection names and structure)

**Example:**

```typescript
import { CoreReporter } from '@lytics/playwright-reporter';
import { FirestoreAdapter } from '@lytics/playwright-adapters-internal/firestore';

export default {
  reporter: [
    ['list'],
    [
      new CoreReporter({
        adapters: [
          new FirestoreAdapter({
            projectId: 'my-gcp-project',
            credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
            // Configure your own collection names to match your Firestore schema
            collections: {
              testRuns: 'your_test_runs_collection',
              testCases: 'your_test_cases_collection',
              latestTestCases: 'your_latest_test_cases_collection',
            },
            skipConditions: {
              skipPullRequests: true,
            },
          }),
        ],
      }),
    ],
  ],
};
```

**Configuration:**

```typescript
interface FirestoreAdapterConfig {
  /** GCP project ID (required) */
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
```

## Authentication

The FirestoreAdapter supports two authentication methods:

### 1. Application Default Credentials (ADC) - Recommended

When `credentials` is not provided, the adapter uses Application Default Credentials. This is the recommended approach for production environments.

**Setup:**

```bash
# Set the GOOGLE_APPLICATION_CREDENTIALS environment variable
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json

# Or use gcloud CLI to authenticate
gcloud auth application-default login
```

**Usage:**

```typescript
new FirestoreAdapter({
  projectId: 'my-gcp-project',
  // credentials not provided - uses ADC
});
```

### 2. Service Account JSON

Provide service account credentials directly as a JSON string or object.

**Usage:**

```typescript
// From environment variable (JSON string)
new FirestoreAdapter({
  projectId: 'my-gcp-project',
  credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
});

// Or as an object
new FirestoreAdapter({
  projectId: 'my-gcp-project',
  credentials: {
    type: 'service_account',
    project_id: 'my-gcp-project',
    private_key_id: '...',
    private_key: '...',
    client_email: '...',
    // ... other fields
  },
});
```

## Firestore Schema

The adapter writes to three collections that you configure. The data structure follows the `CoreTestResult` and `CoreTestRun` types from `@lytics/playwright-reporter`. Example schema:

### Test Runs Collection

Test run summaries with aggregate statistics (configure your own collection name).

```typescript
{
  runId: string;
  timestamp: string; // ISO 8601
  overallStatus: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'cancelled' | 'interrupted' | 'unknown';
  totalTests: number;
  totalExecutions: number;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  passRate: number;
  averageTestDuration: number;
  slowestTestDuration: number;
  flakyTests: number;
  // ... environment variables spread here
}
```

### Test Cases Collection

Individual test execution records (one document per test execution - configure your own collection name).

```typescript
{
  testCaseId: string;
  journeyId: string;
  title: string;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'cancelled' | 'interrupted' | 'unknown';
  projectName: string;
  errorMessage: Record<string, unknown> | null;
  testSuiteName: string;
  durationMs: number;
  runTimestamp: Timestamp; // Firestore server timestamp
  buildId: string;
  reportLink: string | null;
}
```

### Latest Test Cases Collection

Latest status for each test case (updated on each run, merged - configure your own collection name).

```typescript
{
  journeyId: string;
  title: string;
  testSuiteName: string;
  lastRunResult: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'cancelled' | 'interrupted' | 'unknown';
  lastRunTimestamp: Timestamp; // Firestore server timestamp
  lastRunDurationMs: number;
  lastRunBuildId: string;
  lastRunReportLink: string | null;
  lastRunError: Record<string, unknown> | null;
  projectName: string;
  automationStatus: 'done';
}
```

**Document ID:** Uses `testCaseId` as the document ID for easy lookups.

> **Note:** The exact schema and field names are determined by the `CoreTestResult` and `CoreTestRun` types. You can customize the collection names to match your existing Firestore structure.

## Retry Logic

The adapter automatically retries failed operations with exponential backoff. Retries are only attempted for transient errors (network issues, rate limits, etc.). Non-retryable errors (authentication, invalid data) fail immediately.

**Retryable Errors:**
- Network timeouts
- Rate limit errors
- Temporary service unavailability

**Non-Retryable Errors:**
- Permission denied (authentication)
- Invalid argument (data validation)
- Not found (configuration issues)

## Skip Conditions

The adapter can skip writes based on environment conditions:

```typescript
// Skip writes for pull requests
new FirestoreAdapter({
  projectId: 'my-gcp-project',
  skipConditions: {
    skipPullRequests: true, // Skips when TRIGGER_TYPE=pull_request
  },
});
```

## Error Handling

The adapter uses non-blocking error handling. If a write operation fails after all retries, the error is logged but not thrown. This allows other adapters in the chain to continue processing.

## Environment Variables

- `TRIGGER_TYPE`: Used by `skipPullRequests` condition. Set to `'pull_request'` to skip writes.

## License

MIT - While this package is designed for Contentstack's internal use, it's published publicly for transparency. You'll need to configure your own Firestore schema and collection names to use it.

