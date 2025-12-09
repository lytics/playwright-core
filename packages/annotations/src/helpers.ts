import { createLogger } from '@lytics/kero';
import type { TestInfo } from '@playwright/test';
import type { ContentstackAnnotations, TestAnnotations } from './types';
import { validateContentstackAnnotations } from './validators';

/**
 * Logger for playwright-annotations
 *
 * Enable debug logging with:
 * ```bash
 * PLAYWRIGHT_ANNOTATIONS_DEBUG=true npx playwright test
 * ```
 *
 * Or set LOG_LEVEL=debug for more control.
 */
const logger = createLogger({
  preset: process.env.NODE_ENV === 'production' ? 'production' : 'development',
  level: process.env.PLAYWRIGHT_ANNOTATIONS_DEBUG ? 'debug' : 'warn',
  context: { pkg: 'playwright-annotations' },
});

/**
 * Generic helper: Push any annotations to a test
 *
 * This is the base helper that works with any annotation schema.
 * Teams can use this directly or create schema-specific wrappers.
 *
 * @example
 * ```typescript
 * // With custom schema
 * interface MyAnnotations extends TestAnnotations {
 *   featureArea: string;
 *   ticketId: string;
 * }
 *
 * pushAnnotations(testInfo, {
 *   featureArea: "auth",
 *   ticketId: "JIRA-123"
 * });
 * ```
 */
export function pushAnnotations<T extends TestAnnotations>(
  testInfo: TestInfo,
  annotations: T
): void {
  logger.debug(
    { testTitle: testInfo.title, annotations, existingAnnotations: testInfo.annotations },
    'pushAnnotations called'
  );

  for (const [key, value] of Object.entries(annotations)) {
    if (value !== undefined) {
      const description = Array.isArray(value) ? value.join(', ') : value;
      logger.debug({ key, description }, 'Adding annotation');
      testInfo.annotations.push({
        type: key,
        description,
      });
    }
  }

  logger.debug({ finalAnnotations: testInfo.annotations }, 'pushAnnotations complete');
}

/**
 * Extract generic annotations from a test case
 *
 * @example
 * ```typescript
 * const annotations = getAnnotations(test);
 * // Returns: { [key: string]: string }
 * ```
 */
export function getAnnotations<T extends TestAnnotations = TestAnnotations>(test: {
  annotations: Array<{ type: string; description?: string }>;
}): Partial<T> {
  const result: Record<string, string> = {};

  for (const annotation of test.annotations) {
    if (annotation.description) {
      result[annotation.type] = annotation.description;
    }
  }

  return result as Partial<T>;
}

// ============================================================================
// Contentstack/Lytics-Specific Helpers
// ============================================================================
// These are convenience wrappers for the Contentstack annotation schema.
// Other teams can create similar helpers for their own schemas.
// ============================================================================

/**
 * Contentstack helper: Push suite-level annotation
 *
 * Use in `beforeEach` at describe level to set the suite for all tests.
 *
 * @example
 * ```typescript
 * test.describe("My Feature", () => {
 *   test.beforeEach(async ({}, testInfo) => {
 *     pushSuiteAnnotation(testInfo, "ACCOUNT_SECURITY");
 *   });
 * });
 * ```
 */
export function pushSuiteAnnotation(testInfo: TestInfo, testSuiteName: string): void {
  logger.debug(
    { testTitle: testInfo.title, testSuiteName, existingAnnotations: testInfo.annotations },
    'pushSuiteAnnotation called'
  );

  testInfo.annotations.push({
    type: 'testSuiteName',
    description: testSuiteName,
  });

  logger.debug({ finalAnnotations: testInfo.annotations }, 'pushSuiteAnnotation complete');
}

/**
 * Contentstack helper: Push test-level annotations with validation
 *
 * Use in individual `test()` blocks. Validates annotations before pushing.
 * Requires `testSuiteName` to be set first via `pushSuiteAnnotation`.
 *
 * @example
 * ```typescript
 * test("my test", async ({}, testInfo) => {
 *   pushTestAnnotations(testInfo, {
 *     journeyId: "ACCOUNT_SECURITY_VIEW-TOKENS",
 *     testCaseId: "ACCOUNT_SECURITY_VIEW-TOKENS_VALID",
 *   });
 * });
 * ```
 *
 * @throws {Error} If testSuiteName not set or validation fails
 */
export function pushTestAnnotations(
  testInfo: TestInfo,
  annotations: {
    journeyId: string;
    testCaseId: string;
  }
): void {
  logger.debug(
    { testTitle: testInfo.title, annotations, existingAnnotations: testInfo.annotations },
    'pushTestAnnotations called'
  );

  // Get suite name from existing annotations
  const testSuiteName = testInfo.annotations.find((a) => a.type === 'testSuiteName')?.description;

  logger.debug(
    {
      found: !!testSuiteName,
      testSuiteName,
      allAnnotationTypes: testInfo.annotations.map((a) => a.type),
    },
    'Looking for testSuiteName in existing annotations'
  );

  if (!testSuiteName) {
    const errorMsg =
      'testSuiteName must be set before calling pushTestAnnotations. ' +
      'Use pushSuiteAnnotation in beforeEach first.';
    logger.error({ existingAnnotations: testInfo.annotations }, 'testSuiteName not found');
    throw new Error(errorMsg);
  }

  // Validate complete annotation set
  const fullAnnotations = {
    testSuiteName,
    journeyId: annotations.journeyId,
    testCaseId: annotations.testCaseId,
  };

  logger.debug(fullAnnotations, 'Validating annotations');

  const validation = validateContentstackAnnotations(fullAnnotations);

  logger.debug({ ...validation }, 'Validation result');

  if (!validation.valid) {
    const errorMsg = `Invalid annotations:\n${validation.errors.join('\n')}`;
    logger.error({ errors: validation.errors, annotations: fullAnnotations }, 'Validation failed');
    throw new Error(errorMsg);
  }

  if (validation.warnings.length > 0) {
    logger.warn({ warnings: validation.warnings }, 'Annotation warnings');
  }

  // Push annotations
  logger.debug('Pushing journeyId and testCaseId annotations');
  testInfo.annotations.push(
    { type: 'journeyId', description: annotations.journeyId },
    { type: 'testCaseId', description: annotations.testCaseId }
  );

  logger.debug({ finalAnnotations: testInfo.annotations }, 'pushTestAnnotations complete');
}

/**
 * Contentstack helper: Push all annotations at once
 *
 * Alternative to separate suite/test helpers. Validates before pushing.
 *
 * @example
 * ```typescript
 * test("my test", async ({}, testInfo) => {
 *   pushContentstackAnnotations(testInfo, {
 *     testSuiteName: "ACCOUNT_SECURITY",
 *     journeyId: "ACCOUNT_SECURITY_VIEW-TOKENS",
 *     testCaseId: "ACCOUNT_SECURITY_VIEW-TOKENS_VALID",
 *   });
 * });
 * ```
 *
 * @throws {Error} If validation fails
 */
export function pushContentstackAnnotations(
  testInfo: TestInfo,
  annotations: ContentstackAnnotations
): void {
  logger.debug(
    { testTitle: testInfo.title, annotations, existingAnnotations: testInfo.annotations },
    'pushContentstackAnnotations called'
  );

  logger.debug({ ...annotations }, 'Validating annotations');
  const validation = validateContentstackAnnotations(annotations);
  logger.debug({ ...validation }, 'Validation result');

  if (!validation.valid) {
    const errorMsg = `Invalid annotations:\n${validation.errors.join('\n')}`;
    logger.error({ errors: validation.errors, annotations }, 'Validation failed');
    throw new Error(errorMsg);
  }

  if (validation.warnings.length > 0) {
    logger.warn({ warnings: validation.warnings }, 'Annotation warnings');
  }

  logger.debug('Pushing all annotations');
  testInfo.annotations.push(
    { type: 'testSuiteName', description: annotations.testSuiteName },
    { type: 'journeyId', description: annotations.journeyId },
    { type: 'testCaseId', description: annotations.testCaseId }
  );

  logger.debug({ finalAnnotations: testInfo.annotations }, 'pushContentstackAnnotations complete');
}

/**
 * Contentstack helper: Extract Contentstack annotations from a test case
 *
 * @example
 * ```typescript
 * const annotations = getContentstackAnnotations(test);
 * if (annotations) {
 *   console.log(annotations.journeyId);
 * }
 * ```
 *
 * @returns Contentstack annotations or null if incomplete
 */
export function getContentstackAnnotations(test: {
  annotations: Array<{ type: string; description?: string }>;
}): ContentstackAnnotations | null {
  const testSuiteName = test.annotations.find((a) => a.type === 'testSuiteName')?.description;
  const journeyId = test.annotations.find((a) => a.type === 'journeyId')?.description;
  const testCaseId = test.annotations.find((a) => a.type === 'testCaseId')?.description;

  if (!testSuiteName || !journeyId || !testCaseId) {
    return null;
  }

  return { testSuiteName, journeyId, testCaseId };
}

// Legacy alias for backward compatibility
/** @deprecated Use getContentstackAnnotations instead */
export const getAnnotations_deprecated = getContentstackAnnotations;
