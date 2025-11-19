import type { TestInfo } from '@playwright/test';
import type { TestAnnotations, ContentstackAnnotations } from './types';
import { validateContentstackAnnotations } from './validators';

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
  for (const [key, value] of Object.entries(annotations)) {
    if (value !== undefined) {
      const description = Array.isArray(value) ? value.join(', ') : value;
      testInfo.annotations.push({
        type: key,
        description,
      });
    }
  }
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
export function getAnnotations<T extends TestAnnotations = TestAnnotations>(
  test: { annotations: Array<{ type: string; description?: string }> }
): Partial<T> {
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
export function pushSuiteAnnotation(
  testInfo: TestInfo,
  testSuiteName: string
): void {
  testInfo.annotations.push({
    type: 'testSuiteName',
    description: testSuiteName,
  });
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
  // Get suite name from existing annotations
  const testSuiteName = testInfo.annotations.find(
    a => a.type === 'testSuiteName'
  )?.description;

  if (!testSuiteName) {
    throw new Error(
      'testSuiteName must be set before calling pushTestAnnotations. ' +
      'Use pushSuiteAnnotation in beforeEach first.'
    );
  }

  // Validate complete annotation set
  const validation = validateContentstackAnnotations({
    testSuiteName,
    journeyId: annotations.journeyId,
    testCaseId: annotations.testCaseId,
  });

  if (!validation.valid) {
    throw new Error(
      `Invalid annotations:\n${validation.errors.join('\n')}`
    );
  }

  if (validation.warnings.length > 0) {
    console.warn(
      `⚠️  Annotation warnings:\n${validation.warnings.join('\n')}`
    );
  }

  // Push annotations
  testInfo.annotations.push(
    { type: 'journeyId', description: annotations.journeyId },
    { type: 'testCaseId', description: annotations.testCaseId }
  );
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
  const validation = validateContentstackAnnotations(annotations);

  if (!validation.valid) {
    throw new Error(
      `Invalid annotations:\n${validation.errors.join('\n')}`
    );
  }

  if (validation.warnings.length > 0) {
    console.warn(
      `⚠️  Annotation warnings:\n${validation.warnings.join('\n')}`
    );
  }

  testInfo.annotations.push(
    { type: 'testSuiteName', description: annotations.testSuiteName },
    { type: 'journeyId', description: annotations.journeyId },
    { type: 'testCaseId', description: annotations.testCaseId }
  );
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
export function getContentstackAnnotations(
  test: { annotations: Array<{ type: string; description?: string }> }
): ContentstackAnnotations | null {
  const testSuiteName = test.annotations.find(a => a.type === 'testSuiteName')?.description;
  const journeyId = test.annotations.find(a => a.type === 'journeyId')?.description;
  const testCaseId = test.annotations.find(a => a.type === 'testCaseId')?.description;

  if (!testSuiteName || !journeyId || !testCaseId) {
    return null;
  }

  return { testSuiteName, journeyId, testCaseId };
}

// Legacy alias for backward compatibility
/** @deprecated Use getContentstackAnnotations instead */
export const getAnnotations_deprecated = getContentstackAnnotations;
