import type { TestInfo } from '@playwright/test';

/**
 * Generic annotation interface that any team can extend
 * 
 * @example
 * ```typescript
 * // Define your own annotation schema
 * interface MyTeamAnnotations extends TestAnnotations {
 *   featureArea: string;
 *   ticketId: string;
 *   priority: 'high' | 'medium' | 'low';
 * }
 * ```
 */
export interface TestAnnotations {
  [key: string]: string | string[] | undefined;
}

/**
 * Contentstack/Lytics annotation schema
 * 
 * This is the annotation structure used by Lytics and Contentstack teams
 * for journey-driven testing. It provides traceability from tests to user
 * journeys and business requirements.
 * 
 * **Relationship:**
 * ```
 * testSuiteName (1:N) → journeyId (1:N) → testCaseId
 * 
 * ACCOUNT_SECURITY
 *   ├── ACCOUNT_SECURITY_VIEW-TOKENS
 *   │   ├── ACCOUNT_SECURITY_VIEW-TOKENS_VALID
 *   │   └── ACCOUNT_SECURITY_VIEW-TOKENS_EMPTY
 *   └── ACCOUNT_SECURITY_CREATE-TOKEN
 *       └── ACCOUNT_SECURITY_CREATE-TOKEN_VALID
 * ```
 * 
 * **For other teams:** This is a reference implementation. You can:
 * - Use this schema as-is
 * - Extend it with additional fields
 * - Define your own schema by extending `TestAnnotations`
 */
export interface ContentstackAnnotations extends TestAnnotations {
  /**
   * Test Suite: Organizational grouping (product/feature area)
   * 
   * **Scope:** Multiple journeys share one testSuiteName
   * **Set in:** `beforeEach` at describe level
   * 
   * @example
   * ```typescript
   * "ACCOUNT_SECURITY"
   * "USING-PROFILES_AUDIENCES"
   * "DATA-PIPELINES_JOBS"
   * ```
   */
  testSuiteName: string;

  /**
   * Journey ID: Unique identifier for a user journey (test file)
   * 
   * **Scope:** One journey = one test file
   * **Format:** Typically `{testSuiteName}_{JOURNEY-NAME}`
   * **Set in:** Each `test()` function (same for all test cases in journey)
   * 
   * @example
   * ```typescript
   * "ACCOUNT_SECURITY_VIEW-TOKENS"
   * "USING-PROFILES_AUDIENCE-EXPORT"
   * "DATA-PIPELINES_JOBS_CREATE"
   * ```
   */
  journeyId: string;

  /**
   * Test Case ID: Unique identifier for a test scenario
   * 
   * **Scope:** One test case = one `test()` block
   * **Format:** `{journeyId}_{SCENARIO}` or `{journeyId}-{SCENARIO}`
   * **Set in:** Each `test()` function (unique per test)
   * 
   * @example
   * ```typescript
   * "ACCOUNT_SECURITY_VIEW-TOKENS_VALID"
   * "ACCOUNT_SECURITY_VIEW-TOKENS_EMPTY"
   * "USING-PROFILES_AUDIENCE-EXPORT_INVALID"
   * ```
   * 
   * **Important:** Must be globally unique and stable (used for trend analysis)
   */
  testCaseId: string;

  /**
   * Optional: Tags for test categorization
   * 
   * @example
   * ```typescript
   * ["@smoke", "@regression"]
   * ["@flaky"]
   * ```
   */
  tags?: string[];
}

/**
 * Playwright TestInfo type for convenience
 */
export type { TestInfo };
