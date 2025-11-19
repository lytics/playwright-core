import { describe, expect, it } from 'vitest';
import type { ContentstackAnnotations, TestAnnotations } from './types';
import { createValidator, validateContentstackAnnotations } from './validators';

describe('@lytics/playwright-annotations', () => {
  describe('Generic Validator Factory', () => {
    interface CustomAnnotations extends TestAnnotations {
      featureArea: string;
      ticketId: string;
    }

    it('should create custom validator', () => {
      const validator = createValidator<CustomAnnotations>({
        rules: [
          (annotations) => ({
            valid: Boolean(annotations.featureArea),
            errors: annotations.featureArea ? [] : ['featureArea is required'],
            warnings: [],
          }),
          (annotations) => ({
            valid: /^[A-Z]+-\d+$/.test(annotations.ticketId),
            errors: /^[A-Z]+-\d+$/.test(annotations.ticketId)
              ? []
              : ['ticketId must match pattern'],
            warnings: [],
          }),
        ],
      });

      const validResult = validator({
        featureArea: 'auth',
        ticketId: 'JIRA-123',
      });

      expect(validResult.valid).toBe(true);
      expect(validResult.errors).toHaveLength(0);
    });

    it('should aggregate errors from multiple rules', () => {
      const validator = createValidator<CustomAnnotations>({
        rules: [
          (annotations) => ({
            valid: Boolean(annotations.featureArea),
            errors: annotations.featureArea ? [] : ['featureArea is required'],
            warnings: [],
          }),
          (annotations) => ({
            valid: Boolean(annotations.ticketId),
            errors: annotations.ticketId ? [] : ['ticketId is required'],
            warnings: [],
          }),
        ],
      });

      const result = validator({
        featureArea: '',
        ticketId: '',
      });

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(2);
      expect(result.errors).toContain('featureArea is required');
      expect(result.errors).toContain('ticketId is required');
    });
  });

  describe('Contentstack Validator', () => {
    it('should pass for valid annotations', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'ACCOUNT_SECURITY',
        journeyId: 'ACCOUNT_SECURITY_VIEW-TOKENS',
        testCaseId: 'ACCOUNT_SECURITY_VIEW-TOKENS_VALID',
      };

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should allow flexible delimiters (hyphens vs underscores)', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'HOME_DASHBOARD',
        journeyId: 'HOME-DASHBOARD_RECIPE-REPORT', // Hyphen variant
        testCaseId: 'HOME-DASHBOARD_RECIPE-REPORT_VALID',
      };

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
    });

    it('should fail when testCaseId does not start with journeyId', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'ACCOUNT_SECURITY',
        journeyId: 'ACCOUNT_SECURITY_VIEW-TOKENS',
        testCaseId: 'DIFFERENT_JOURNEY_VALID', // Wrong!
      };

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('testCaseId');
      expect(result.errors[0]).toContain('must start with journeyId');
    });

    it('should fail when testCaseId is identical to journeyId', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'ACCOUNT_SECURITY',
        journeyId: 'ACCOUNT_SECURITY_VIEW-TOKENS',
        testCaseId: 'ACCOUNT_SECURITY_VIEW-TOKENS', // No scenario suffix!
      };

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('identical to journeyId');
    });

    it('should warn when journeyId does not start with testSuiteName', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'ACCOUNT_SECURITY',
        journeyId: 'DIFFERENT_SUITE_VIEW-TOKENS',
        testCaseId: 'DIFFERENT_SUITE_VIEW-TOKENS_VALID',
      };

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(true); // Valid, but with warning
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain("doesn't start with testSuiteName");
    });

    it('should fail when required fields are missing', () => {
      const annotations = {
        testSuiteName: '',
        journeyId: 'TEST',
        testCaseId: 'TEST_VALID',
      } as ContentstackAnnotations;

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      // Should have error about testSuiteName being empty
      const hasTestSuiteNameError = result.errors.some((e) => e.includes('testSuiteName'));
      expect(hasTestSuiteNameError).toBe(true);
    });

    it('should handle all missing fields', () => {
      const annotations = {
        testSuiteName: '',
        journeyId: '',
        testCaseId: '',
      } as ContentstackAnnotations;

      const result = validateContentstackAnnotations(annotations);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });

    it('should normalize complex delimiter patterns', () => {
      const annotations: ContentstackAnnotations = {
        testSuiteName: 'USING-PROFILES_AUDIENCES',
        journeyId: 'USING_PROFILES-AUDIENCES_EXPORT', // Mixed delimiters
        testCaseId: 'USING_PROFILES-AUDIENCES_EXPORT-VALID',
      };

      const result = validateContentstackAnnotations(annotations);

      // Should pass because normalized versions match
      expect(result.valid).toBe(true);
    });
  });
});
