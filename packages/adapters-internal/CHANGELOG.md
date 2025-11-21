# @lytics/playwright-adapters-internal

## 0.2.0

### Minor Changes

- 30970dd: Implement FirestoreAdapter for @lytics/playwright-adapters-internal

  - Add FirestoreAdapter with retry logic and exponential backoff for transient failures
  - Support GCP authentication via Application Default Credentials (ADC) or Service Account JSON
  - Write to three Firestore collections (test_runs, individual_test_runs, latest_test_cases)
  - Add skip conditions for pull requests
  - Comprehensive test coverage (27 tests)
  - Full README documentation with authentication setup and Firestore schema
