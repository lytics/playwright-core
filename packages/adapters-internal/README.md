# @lytics/playwright-adapters-internal

Contentstack-specific storage adapters for the Playwright reporter framework. This package is published to GitHub Packages and is intended for internal use within Contentstack.

## Installation

```bash
npm install @lytics/playwright-adapters-internal --registry=https://npm.pkg.github.com
# or
pnpm add @lytics/playwright-adapters-internal --registry=https://npm.pkg.github.com
```

**Note:** You must authenticate with GitHub Packages to install this package. See [GitHub Packages documentation](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry) for authentication setup.

## Adapters

### FirestoreAdapter

Writes test results to Google Cloud Firestore using the Contentstack schema. Supports automatic retry with exponential backoff for transient failures.

**Features:**
- Writes to three collections: `test_runs`, `individual_test_runs`, and `latest_test_cases`
- Automatic retry with exponential backoff for transient failures
- GCP authentication via Application Default Credentials (ADC) or Service Account JSON
- Optional skip conditions (e.g., skip PR runs)
- Non-blocking error handling (allows other adapters to continue)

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
            collections: {
              testRuns: 'test_runs',
              testCases: 'individual_test_runs',
              latestTestCases: 'latest_test_cases',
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
  /** Collection names for different data types */
  collections?: {
    /** Collection for test run summaries (default: 'test_runs') */
    testRuns?: string;
    /** Collection for individual test executions (default: 'individual_test_runs') */
    testCases?: string;
    /** Collection for latest test case status (default: 'latest_test_cases') */
    latestTestCases?: string;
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

The adapter writes to three collections with the following schemas:

### `test_runs` Collection

Test run summaries with aggregate statistics.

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

### `individual_test_runs` Collection

Individual test execution records (one document per test execution).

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

### `latest_test_cases` Collection

Latest status for each test case (updated on each run, merged).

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

Internal use only - Contentstack.

