---
"@lytics/playwright-annotations": minor
---

Add debug mode for troubleshooting annotation issues using @lytics/kero logger

Set `PLAYWRIGHT_ANNOTATIONS_DEBUG=true` to enable verbose logging that shows:
- When each annotation helper is called
- What annotations exist at each step  
- Validation results and errors

Example usage:
```bash
PLAYWRIGHT_ANNOTATIONS_DEBUG=true npx playwright test
```

This release adds `@lytics/kero` as a dependency for structured logging with pretty output in development and JSON in production.

