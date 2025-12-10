/**
 * Latest version information for published packages
 * Update this file when releasing new versions
 */

export const latestVersions = {
  annotations: '0.2.0',
  reporter: '0.1.1',
  adapters: '1.0.1',
} as const;

export const versionString = `@lytics/playwright-annotations@${latestVersions.annotations}, @lytics/playwright-reporter@${latestVersions.reporter}, @lytics/playwright-adapters@${latestVersions.adapters}`;
