---
"@lytics/playwright-adapters": major
---

Merge `@lytics/playwright-adapters-internal` into `@lytics/playwright-adapters`

**Breaking Change:** The `@lytics/playwright-adapters-internal` package has been removed and merged into `@lytics/playwright-adapters`.

**Migration:**
- **Before:** `import { FirestoreAdapter } from '@lytics/playwright-adapters-internal/firestore';`
- **After:** `import { FirestoreAdapter } from '@lytics/playwright-adapters/firestore';`

All adapters (FilesystemAdapter, SlackAdapter, FirestoreAdapter) are now available in a single package, reducing maintenance overhead.
