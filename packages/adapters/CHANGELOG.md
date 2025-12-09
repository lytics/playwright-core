# @lytics/playwright-adapters

## 1.0.1

### Patch Changes

- Updated dependencies [5bc4bdb]
  - @lytics/playwright-annotations@0.2.0
  - @lytics/playwright-reporter@0.1.1

## 1.0.0

### Major Changes

- b5eb188: Merge `@lytics/playwright-adapters-internal` into `@lytics/playwright-adapters`

  **Breaking Change:** The `@lytics/playwright-adapters-internal` package has been removed and merged into `@lytics/playwright-adapters`.

  **Migration:**

  - **Before:** `import { FirestoreAdapter } from '@lytics/playwright-adapters-internal/firestore';`
  - **After:** `import { FirestoreAdapter } from '@lytics/playwright-adapters/firestore';`

  All adapters (FilesystemAdapter, SlackAdapter, FirestoreAdapter) are now available in a single package, reducing maintenance overhead.

## 0.2.0

### Minor Changes

- 7b693dd: Add FilesystemAdapter and SlackAdapter implementations for the Playwright reporter framework.

  - **FilesystemAdapter**: Writes test results to JSON files with organized directory structure
  - **SlackAdapter**: Sends test summaries to Slack using @lytics/playwright-slack
  - Comprehensive test coverage (42 tests)
  - Full README documentation with examples
