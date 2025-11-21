import type { CoreTestResult, CoreTestRun, ResultAdapter } from '@lytics/playwright-reporter';

/**
 * Configuration for SlackAdapter
 */
export interface SlackAdapterConfig {
  /** Slack webhook URL (can also be set via SLACK_WEBHOOK_URL env var) */
  webhookUrl?: string;
  /** Environment label (e.g., 'Production', 'Staging') - defaults to TEST_ENV or 'Production' */
  environment?: string;
  /** Only send notifications in production (default: true) */
  productionOnly?: boolean;
  /** Skip notifications for pull requests (default: true) */
  skipPullRequests?: boolean;
  /** Dashboard URL for test reports */
  dashboardUrl?: string;
  /** CI job URL (can also be set via CI_JOB_URL env var) */
  ciJobUrl?: string;
  /** Artifact base URL (can also be set via ARTIFACT_BASE_URL env var) */
  artifactBaseUrl?: string;
  /** Trigger type (can also be set via TRIGGER_TYPE env var) */
  triggerType?: string;
}

/**
 * Slack adapter that sends test results to Slack using @lytics/playwright-slack.
 *
 * This adapter wraps the PlaywrightNotifier to integrate with the CoreReporter
 * adapter pattern. It collects test results and sends a formatted summary at
 * the end of the test run.
 *
 * @example
 * ```typescript
 * import { SlackAdapter } from '@lytics/playwright-adapters/slack';
 *
 * const adapter = new SlackAdapter({
 *   webhookUrl: process.env.SLACK_WEBHOOK_URL,
 *   environment: 'Production',
 *   productionOnly: true
 * });
 * ```
 */
export class SlackAdapter implements ResultAdapter {
  private config: Required<
    Omit<
      SlackAdapterConfig,
      'webhookUrl' | 'environment' | 'dashboardUrl' | 'ciJobUrl' | 'artifactBaseUrl' | 'triggerType'
    >
  > & {
    webhookUrl: string;
    environment: string;
    dashboardUrl?: string;
    ciJobUrl?: string;
    artifactBaseUrl?: string;
    triggerType?: string;
  };
  private testResults: CoreTestResult[] = [];
  // Track test results by testCaseId to identify flaky tests
  private testResultsByCaseId: Map<string, CoreTestResult[]> = new Map();

  constructor(config: SlackAdapterConfig = {}) {
    const webhookUrl = config.webhookUrl || process.env.SLACK_WEBHOOK_URL;
    const testEnv = config.environment || process.env.TEST_ENV || 'Production';
    const ciJobUrl = config.ciJobUrl || process.env.CI_JOB_URL;
    const artifactBaseUrl = config.artifactBaseUrl || process.env.ARTIFACT_BASE_URL;
    const triggerType = config.triggerType || process.env.TRIGGER_TYPE || 'manual';

    if (!webhookUrl) {
      throw new Error(
        'SlackAdapter: webhookUrl is required (provide via config or SLACK_WEBHOOK_URL env var)'
      );
    }

    this.config = {
      webhookUrl,
      environment: testEnv,
      productionOnly: config.productionOnly ?? true,
      skipPullRequests: config.skipPullRequests ?? true,
      dashboardUrl: config.dashboardUrl,
      ciJobUrl,
      artifactBaseUrl,
      triggerType,
    };
  }

  async initialize(): Promise<void> {
    // Check if notifications should be sent
    const shouldSend = this.shouldSendNotification();
    if (!shouldSend) {
      const reasons = this.getSkipReasons();
      console.log('ℹ️ [SlackAdapter] Slack notifications disabled');
      for (const reason of reasons) {
        console.log(`   Reason: ${reason}`);
      }
    }
    this.testResults = [];
    this.testResultsByCaseId.clear();
  }

  async writeTestResult(result: CoreTestResult): Promise<void> {
    // Collect test results for later processing
    this.testResults.push(result);

    // Track results by testCaseId to identify flaky tests
    const existing = this.testResultsByCaseId.get(result.testCaseId) || [];
    existing.push(result);
    this.testResultsByCaseId.set(result.testCaseId, existing);
  }

  async writeTestRun(run: CoreTestRun): Promise<void> {
    // Check if we should send notification
    if (!this.shouldSendNotification()) {
      return;
    }

    // Don't send if no tests ran
    if (run.totalTests === 0) {
      console.log('ℹ️ [SlackAdapter] No tests ran, skipping Slack notification');
      return;
    }

    try {
      const { PlaywrightNotifier } = await import('@lytics/playwright-slack');
      const { SlackClient } = await import('@lytics/slack-client');

      const slackClient = new SlackClient({
        webhook_url: this.config.webhookUrl,
      });

      const notifier = new PlaywrightNotifier(slackClient, {
        environment: this.config.environment,
      });

      // Build failed test details
      const failedTests = this.testResults
        .filter((result) => result.status === 'failed' || result.status === 'timedOut')
        .map((result) => ({
          name: result.title,
          error: result.error?.message || 'Unknown error',
          reportUrl: this.config.artifactBaseUrl || result.reportLink,
        }));

      // Find flaky tests (passed after retry)
      // A test is flaky if it eventually passed but had multiple results (retries)
      const flakyTests = Array.from(this.testResultsByCaseId.entries())
        .filter(([_, results]) => {
          const lastResult = results[results.length - 1];
          return lastResult.status === 'passed' && results.length > 1;
        })
        .map(([_testCaseId, results]) => ({
          name: results[results.length - 1].title,
          retries: results.length - 1, // Number of retries = total attempts - 1
        }));

      // Send notification
      await notifier.sendTestResults({
        total: run.totalTests,
        passed: run.passed,
        failed: failedTests,
        flaky: flakyTests,
        skipped: run.skipped,
        duration: Math.round(run.durationMs / 1000), // Convert ms to seconds
        trigger: this.config.triggerType || 'manual',
        dashboardUrl: this.config.dashboardUrl,
        actionUrl: this.config.ciJobUrl,
      });

      console.log('✅ [SlackAdapter] Successfully sent test results to Slack');
      console.log(
        `   Total: ${run.totalTests} | Passed: ${run.passed} | Failed: ${run.failed} | Skipped: ${run.skipped} | Flaky: ${run.flakyTests}`
      );
    } catch (error) {
      console.error('🛑 [SlackAdapter] Failed to send Slack notification:');
      console.error(`   ${error instanceof Error ? error.message : String(error)}`);
      // Don't throw - allow other adapters to continue
    }
  }

  async close(): Promise<void> {
    // No cleanup needed for Slack adapter
  }

  /**
   * Check if notifications should be sent based on configuration
   */
  private shouldSendNotification(): boolean {
    const isProduction = this.config.environment.toLowerCase() === 'production';
    const isPullRequest = this.config.triggerType?.toLowerCase() === 'pull_request';

    if (this.config.productionOnly && !isProduction) {
      return false;
    }

    if (this.config.skipPullRequests && isPullRequest) {
      return false;
    }

    return true;
  }

  /**
   * Get reasons why notifications are skipped
   */
  private getSkipReasons(): string[] {
    const reasons: string[] = [];
    const isProduction = this.config.environment.toLowerCase() === 'production';
    const isPullRequest = this.config.triggerType?.toLowerCase() === 'pull_request';

    if (this.config.productionOnly && !isProduction) {
      reasons.push(`TEST_ENV is not 'production' (current: ${this.config.environment})`);
    }

    if (this.config.skipPullRequests && isPullRequest) {
      reasons.push(`TRIGGER_TYPE is 'pull_request'`);
    }

    return reasons;
  }
}
