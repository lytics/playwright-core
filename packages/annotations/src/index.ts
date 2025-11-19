/**
 * @lytics/playwright-annotations
 * 
 * Generic annotation framework for Playwright tests with Contentstack/Lytics conventions.
 * 
 * ## For Everyone
 * 
 * This package provides a generic annotation framework that any team can use:
 * - Type-safe annotation helpers
 * - Flexible validation framework
 * - Works with any annotation schema
 * 
 * ## For Contentstack/Lytics Teams
 * 
 * Includes specific annotation conventions for journey-driven testing:
 * - `testSuiteName` / `journeyId` / `testCaseId` pattern
 * - Validation rules for naming conventions
 * - Convenience helpers
 * 
 * @example
 * ```typescript
 * // Generic usage (any team)
 * import { pushAnnotations } from '@lytics/playwright-annotations';
 * 
 * pushAnnotations(testInfo, {
 *   myField: 'value',
 *   myOtherField: 'another value'
 * });
 * ```
 * 
 * @example
 * ```typescript
 * // Contentstack/Lytics usage
 * import { pushSuiteAnnotation, pushTestAnnotations } from '@lytics/playwright-annotations';
 * 
 * test.beforeEach(async ({}, testInfo) => {
 *   pushSuiteAnnotation(testInfo, "ACCOUNT_SECURITY");
 * });
 * 
 * test("my test", async ({}, testInfo) => {
 *   pushTestAnnotations(testInfo, {
 *     journeyId: "ACCOUNT_SECURITY_VIEW-TOKENS",
 *     testCaseId: "ACCOUNT_SECURITY_VIEW-TOKENS_VALID",
 *   });
 * });
 * ```
 * 
 * @packageDocumentation
 */

// ============================================================================
// Generic Types & Interfaces
// ============================================================================

export type {
  TestAnnotations,
  ContentstackAnnotations,
  ExtendedAnnotations,
  TestInfo,
} from './types';

// ============================================================================
// Generic Helpers
// ============================================================================

export {
  pushAnnotations,
  getAnnotations,
} from './helpers';

// ============================================================================
// Contentstack/Lytics-Specific Helpers
// ============================================================================

export {
  pushSuiteAnnotation,
  pushTestAnnotations,
  pushContentstackAnnotations,
  getContentstackAnnotations,
} from './helpers';

// ============================================================================
// Validation Framework
// ============================================================================

export type {
  ValidationResult,
  ValidationRule,
} from './validators';

export {
  createValidator,
  validateContentstackAnnotations,
} from './validators';
