/**
 * Core type definitions for Playwright test reporting.
 * These types are product-agnostic and can be used across different projects.
 */

import type { ContentstackAnnotations } from '@lytics/playwright-annotations';

/**
 * Re-export ContentstackAnnotations for convenience
 */
export type { ContentstackAnnotations as TestAnnotations };

/**
 * Structured error information from a test failure.
 */
export interface TestError {
  matcher: string;
  expected: string;
  actual: string;
  locator: string;
  location: {
    file: string;
    line: number;
    column: number;
  };
  message: string;
  snippet: string[];
}

/**
 * Individual test result with full metadata.
 */
export interface CoreTestResult {
  testCaseId: string;
  journeyId: string;
  title: string;
  annotations: ContentstackAnnotations;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'cancelled' | 'interrupted' | 'unknown';
  projectName: string;
  durationMs: number;
  error?: TestError;
  timestamp: Date;
  buildId: string;
  reportLink?: string;
}

/**
 * Full test run summary with aggregate statistics.
 */
export interface CoreTestRun {
  runId: string;
  timestamp: Date;
  overallStatus:
    | 'passed'
    | 'failed'
    | 'timedOut'
    | 'skipped'
    | 'cancelled'
    | 'interrupted'
    | 'unknown';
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
  environment: Record<string, unknown>;
}
