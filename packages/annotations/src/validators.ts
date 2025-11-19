import type { ContentstackAnnotations } from './types';

/**
 * Generic validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Generic validation rule function
 */
export type ValidationRule<T> = (value: T) => ValidationResult;

/**
 * Factory for creating custom validators
 * 
 * Teams can use this to create validators for their own annotation schemas.
 * 
 * @example
 * ```typescript
 * interface MyAnnotations {
 *   featureArea: string;
 *   ticketId: string;
 * }
 * 
 * const validateMyAnnotations = createValidator<MyAnnotations>({
 *   rules: [
 *     (annotations) => ({
 *       valid: Boolean(annotations.featureArea),
 *       errors: annotations.featureArea ? [] : ['featureArea is required'],
 *       warnings: [],
 *     }),
 *     (annotations) => ({
 *       valid: /^[A-Z]+-\d+$/.test(annotations.ticketId),
 *       errors: /^[A-Z]+-\d+$/.test(annotations.ticketId) 
 *         ? [] 
 *         : ['ticketId must match pattern: PROJECT-123'],
 *       warnings: [],
 *     }),
 *   ]
 * });
 * 
 * const result = validateMyAnnotations({
 *   featureArea: 'auth',
 *   ticketId: 'JIRA-123'
 * });
 * ```
 */
export function createValidator<T>(config: {
  rules: ValidationRule<T>[];
}): (value: T) => ValidationResult {
  return (value: T) => {
    const results = config.rules.map(rule => rule(value));
    return {
      valid: results.every(r => r.valid),
      errors: results.flatMap(r => r.errors),
      warnings: results.flatMap(r => r.warnings),
    };
  };
}

/**
 * Normalize annotation string for comparison
 * 
 * Converts all delimiters (hyphens, underscores) to a common format
 * and lowercases for case-insensitive comparison.
 * 
 * @internal
 */
function normalize(str: string): string {
  return str.toLowerCase().replace(/[-_]/g, '_');
}

/**
 * Contentstack/Lytics annotation validator
 * 
 * Validates the Contentstack annotation schema with these rules:
 * 
 * **Required fields:**
 * - All three annotations must be present and non-empty
 * 
 * **Naming hierarchy:**
 * - `testCaseId` must start with `journeyId` (error if not)
 * - `journeyId` should start with `testSuiteName` (warning if not)
 * 
 * **Uniqueness:**
 * - `testCaseId` cannot be identical to `journeyId` (must have scenario suffix)
 * 
 * **Delimiter flexibility:**
 * - Hyphens and underscores are treated as equivalent for comparison
 * - `HOME_DASHBOARD` and `HOME-DASHBOARD` are considered matching
 * 
 * @example
 * ```typescript
 * const result = validateContentstackAnnotations({
 *   testSuiteName: "ACCOUNT_SECURITY",
 *   journeyId: "ACCOUNT_SECURITY_VIEW-TOKENS",
 *   testCaseId: "ACCOUNT_SECURITY_VIEW-TOKENS_VALID",
 * });
 * 
 * if (!result.valid) {
 *   console.error(result.errors);
 * }
 * ```
 */
export function validateContentstackAnnotations(
  annotations: ContentstackAnnotations
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Required: All must be present
  if (!annotations.testSuiteName?.trim()) {
    errors.push('testSuiteName is required and cannot be empty');
  }
  if (!annotations.journeyId?.trim()) {
    errors.push('journeyId is required and cannot be empty');
  }
  if (!annotations.testCaseId?.trim()) {
    errors.push('testCaseId is required and cannot be empty');
  }

  // If required fields missing, return early
  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  // Normalize for comparison (allow hyphen/underscore flexibility)
  const normalizedSuite = normalize(annotations.testSuiteName);
  const normalizedJourney = normalize(annotations.journeyId);
  const normalizedCase = normalize(annotations.testCaseId);

  // Rule 1: journeyId should start with testSuiteName (warning only)
  if (!normalizedJourney.startsWith(normalizedSuite)) {
    warnings.push(
      `journeyId "${annotations.journeyId}" doesn't start with testSuiteName "${annotations.testSuiteName}". ` +
      `This may make it harder to query tests by suite. ` +
      `Expected something like: "${annotations.testSuiteName}_JOURNEY-NAME"`
    );
  }

  // Rule 2: testCaseId must start with journeyId (error)
  if (!normalizedCase.startsWith(normalizedJourney)) {
    errors.push(
      `testCaseId "${annotations.testCaseId}" must start with journeyId "${annotations.journeyId}". ` +
      `Expected format: "${annotations.journeyId}_SCENARIO" or "${annotations.journeyId}-SCENARIO"`
    );
  }

  // Rule 3: testCaseId must be unique (not just the journeyId)
  if (normalizedCase === normalizedJourney) {
    errors.push(
      `testCaseId "${annotations.testCaseId}" is identical to journeyId. ` +
      `Add a scenario suffix like "_VALID", "_INVALID", "_EMPTY", etc.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
