import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { CoreTestResult, CoreTestRun } from '@lytics/playwright-reporter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FilesystemAdapter } from './FilesystemAdapter';

describe('FilesystemAdapter', () => {
  const testOutputDir = join(process.cwd(), 'test-temp-output');

  beforeEach(async () => {
    // Clean up test directory before each test
    try {
      await rm(testOutputDir, { recursive: true, force: true });
    } catch {
      // Ignore errors if directory doesn't exist
    }
  });

  afterEach(async () => {
    // Clean up test directory after each test
    try {
      await rm(testOutputDir, { recursive: true, force: true });
    } catch {
      // Ignore errors
    }
  });

  describe('constructor', () => {
    it('should create adapter with required config', () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      expect(adapter).toBeInstanceOf(FilesystemAdapter);
    });

    it('should throw error if outputDir is missing', () => {
      expect(() => {
        // @ts-expect-error - testing invalid config
        new FilesystemAdapter({});
      }).toThrow('FilesystemAdapter: outputDir is required');
    });

    it('should use default pretty option', () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      expect(adapter).toBeInstanceOf(FilesystemAdapter);
    });

    it('should accept custom pretty option', () => {
      const adapter = new FilesystemAdapter({
        outputDir: testOutputDir,
        pretty: false,
      });
      expect(adapter).toBeInstanceOf(FilesystemAdapter);
    });
  });

  describe('initialize', () => {
    it('should create output directory', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      // Directory should exist
      const stats = await import('node:fs/promises').then((fs) => fs.stat(testOutputDir));
      expect(stats.isDirectory()).toBe(true);
    });

    it('should create nested directories', async () => {
      const nestedDir = join(testOutputDir, 'nested', 'deep');
      const adapter = new FilesystemAdapter({ outputDir: nestedDir });
      await adapter.initialize();

      const stats = await import('node:fs/promises').then((fs) => fs.stat(nestedDir));
      expect(stats.isDirectory()).toBe(true);
    });

    it('should not throw if directory already exists', async () => {
      await mkdir(testOutputDir, { recursive: true });
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await expect(adapter.initialize()).resolves.not.toThrow();
    });

    it('should throw error with descriptive message on failure', async () => {
      // Create a file with the same name as the directory we want to create
      await mkdir(testOutputDir, { recursive: true });
      const filePath = join(testOutputDir, 'file.txt');
      await import('node:fs/promises').then((fs) => fs.writeFile(filePath, 'test'));

      // Try to create a directory with the same name as the file
      const adapter = new FilesystemAdapter({ outputDir: filePath });
      await expect(adapter.initialize()).rejects.toThrow(
        'FilesystemAdapter: Failed to create output directory'
      );
    });
  });

  describe('writeTestResult', () => {
    it('should write test result to JSON file', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      expect(files.length).toBe(1);
      expect(files[0]).toContain('TEST-001');
      expect(files[0]).toContain('2024-01-01T00-00-00');
      expect(files[0]).toMatch(/\.json$/);
    });

    it('should write pretty-printed JSON by default', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      const content = await readFile(join(testOutputDir, 'test-results', files[0]), 'utf-8');

      // Pretty-printed JSON should have newlines
      expect(content).toContain('\n');
      expect(content).toContain('  '); // Indentation
    });

    it('should write compact JSON when pretty is false', async () => {
      const adapter = new FilesystemAdapter({
        outputDir: testOutputDir,
        pretty: false,
      });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(testResult);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      const content = await readFile(join(testOutputDir, 'test-results', files[0]), 'utf-8');

      // Compact JSON should be on one line
      expect(content).not.toContain('\n');
    });

    it('should serialize Date to ISO string', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const timestamp = new Date('2024-01-01T12:34:56.789Z');
      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        suiteId: 'SUITE-001',
        status: 'passed',
        duration: 1000,
        timestamp,
        retries: 0,
      };

      await adapter.writeTestResult(testResult);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      const content = await readFile(join(testOutputDir, 'test-results', files[0]), 'utf-8');
      const parsed = JSON.parse(content);

      expect(parsed.timestamp).toBe('2024-01-01T12:34:56.789Z');
      expect(typeof parsed.timestamp).toBe('string');
    });

    it('should handle test result with error', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'failed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
        error: {
          message: 'Test failed',
          matcher: 'toBe',
          expected: 'expected value',
          actual: 'actual value',
          locator: 'button',
          location: {
            file: 'test.js',
            line: 1,
            column: 1,
          },
          snippet: ['Error: Test failed'],
        },
      };

      await adapter.writeTestResult(testResult);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      const content = await readFile(join(testOutputDir, 'test-results', files[0]), 'utf-8');
      const parsed = JSON.parse(content);

      expect(parsed.error).toBeDefined();
      expect(parsed.error.message).toBe('Test failed');
    });

    it('should not throw on write failure (allows other adapters to continue)', async () => {
      const adapter = new FilesystemAdapter({
        outputDir: '/invalid/path/that/does/not/exist',
      });

      const testResult: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date(),
        buildId: 'build-123',
      };

      // Should not throw, but should log error
      await expect(adapter.writeTestResult(testResult)).resolves.not.toThrow();
    });

    it('should create unique filenames for multiple results', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const result1: CoreTestResult = {
        testCaseId: 'TEST-001',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 001',
        annotations: {
          testCaseId: 'TEST-001',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 1000,
        timestamp: new Date('2024-01-01T00:00:00Z'),
        buildId: 'build-123',
      };

      const result2: CoreTestResult = {
        testCaseId: 'TEST-002',
        journeyId: 'JOURNEY-001',
        title: 'Test Case 002',
        annotations: {
          testCaseId: 'TEST-002',
          journeyId: 'JOURNEY-001',
          testSuiteName: 'SUITE-001',
        },
        status: 'passed',
        projectName: 'test-project',
        durationMs: 2000,
        timestamp: new Date('2024-01-01T00:01:00Z'),
        buildId: 'build-123',
      };

      await adapter.writeTestResult(result1);
      await adapter.writeTestResult(result2);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-results'))
      );
      expect(files.length).toBe(2);
      expect(files[0]).not.toBe(files[1]);
    });
  });

  describe('writeTestRun', () => {
    it('should write test run to JSON file', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date('2024-01-01T00:00:00Z'),
        overallStatus: 'failed',
        totalTests: 10,
        totalExecutions: 12,
        passed: 8,
        failed: 2,
        skipped: 0,
        durationMs: 5000,
        passRate: 0.8,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(testRun);

      const files = await import('node:fs/promises').then((fs) =>
        fs.readdir(join(testOutputDir, 'test-runs'))
      );
      expect(files.length).toBe(2); // One run file + latest.json
      expect(files.some((f) => f.includes('run-123'))).toBe(true);
      expect(files.some((f) => f === 'latest.json')).toBe(true);
    });

    it('should write latest.json symlink', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date('2024-01-01T00:00:00Z'),
        overallStatus: 'failed',
        totalTests: 10,
        totalExecutions: 12,
        passed: 8,
        failed: 2,
        skipped: 0,
        durationMs: 5000,
        passRate: 0.8,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(testRun);

      const latestContent = await readFile(
        join(testOutputDir, 'test-runs', 'latest.json'),
        'utf-8'
      );
      const parsed = JSON.parse(latestContent);

      expect(parsed.runId).toBe('run-123');
    });

    it('should update latest.json on subsequent runs', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const run1: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date('2024-01-01T00:00:00Z'),
        overallStatus: 'failed',
        totalTests: 10,
        totalExecutions: 12,
        passed: 8,
        failed: 2,
        skipped: 0,
        durationMs: 5000,
        passRate: 0.8,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      const run2: CoreTestRun = {
        runId: 'run-456',
        timestamp: new Date('2024-01-01T01:00:00Z'),
        overallStatus: 'passed',
        totalTests: 15,
        totalExecutions: 15,
        passed: 15,
        failed: 0,
        skipped: 0,
        durationMs: 6000,
        passRate: 1.0,
        averageTestDuration: 400,
        slowestTestDuration: 800,
        flakyTests: 0,
        environment: {},
      };

      await adapter.writeTestRun(run1);
      await adapter.writeTestRun(run2);

      const latestContent = await readFile(
        join(testOutputDir, 'test-runs', 'latest.json'),
        'utf-8'
      );
      const parsed = JSON.parse(latestContent);

      expect(parsed.runId).toBe('run-456');
    });

    it('should serialize Date to ISO string in test run', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      const timestamp = new Date('2024-01-01T12:34:56.789Z');
      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp,
        duration: 5000,
        totalTests: 10,
        passed: 8,
        failed: 2,
        skipped: 0,
        flaky: 0,
      };

      await adapter.writeTestRun(testRun);

      const latestContent = await readFile(
        join(testOutputDir, 'test-runs', 'latest.json'),
        'utf-8'
      );
      const parsed = JSON.parse(latestContent);

      expect(parsed.timestamp).toBe('2024-01-01T12:34:56.789Z');
      expect(typeof parsed.timestamp).toBe('string');
    });

    it('should not throw on write failure (allows other adapters to continue)', async () => {
      const adapter = new FilesystemAdapter({
        outputDir: '/invalid/path/that/does/not/exist',
      });

      const testRun: CoreTestRun = {
        runId: 'run-123',
        timestamp: new Date(),
        overallStatus: 'failed',
        totalTests: 10,
        totalExecutions: 12,
        passed: 8,
        failed: 2,
        skipped: 0,
        durationMs: 5000,
        passRate: 0.8,
        averageTestDuration: 500,
        slowestTestDuration: 1000,
        flakyTests: 0,
        environment: {},
      };

      // Should not throw, but should log error
      await expect(adapter.writeTestRun(testRun)).resolves.not.toThrow();
    });
  });

  describe('close', () => {
    it('should complete without error', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      await expect(adapter.close()).resolves.not.toThrow();
    });

    it('should be callable multiple times', async () => {
      const adapter = new FilesystemAdapter({ outputDir: testOutputDir });
      await adapter.initialize();

      await adapter.close();
      await expect(adapter.close()).resolves.not.toThrow();
    });
  });
});
