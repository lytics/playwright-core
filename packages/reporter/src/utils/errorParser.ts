import type { TestError } from '../types';

/**
 * Cleans and structures error messages from Playwright test failures.
 *
 * Extracts relevant information like expected/actual values, matchers, and locators
 * from raw Playwright error objects.
 *
 * @param error - Raw error object from Playwright
 * @returns Structured error information, or null if no error
 *
 * @example
 * ```typescript
 * const error = parseError(result.errors[0]);
 * if (error) {
 *   console.log(`Expected: ${error.expected}, Got: ${error.actual}`);
 * }
 * ```
 */
// biome-ignore lint/suspicious/noExplicitAny: Error objects from Playwright can have various shapes
export function parseError(error: any): TestError | null {
  if (!error) return null;

  // Remove ANSI codes from message for clean storage
  // biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI escape codes are intentional
  const cleanMessage = error.message ? error.message.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '') : '';

  // Parse the error message to extract expected/actual values and matcher
  let expected = '';
  let actual = '';
  let matcher = 'unknown';
  let locator = '';

  // Extract expected and actual from the message
  if (cleanMessage.includes('Expected:') && cleanMessage.includes('Received:')) {
    const expectedMatch = cleanMessage.match(/Expected:\s*(.+?)(?:\n|$)/);
    const receivedMatch = cleanMessage.match(/Received:\s*(.+?)(?:\n|$)/);

    if (expectedMatch) {
      expected = expectedMatch[1].trim();
    }
    if (receivedMatch) {
      actual = receivedMatch[1].trim();
    }
  }

  // Extract matcher name from the message
  if (cleanMessage.includes('Expect')) {
    const expectMatch = cleanMessage.match(/Expect "([^"]+)"/);
    if (expectMatch) {
      [, matcher] = expectMatch;
    }
  }

  // Handle waitFor operations
  if (cleanMessage.includes('waitFor') && cleanMessage.includes('to be')) {
    matcher = 'waitFor';
    const waitForMatch = cleanMessage.match(/waiting for (.+?) to be (.+?)(?:\n|$)/);
    if (waitForMatch) {
      locator = waitForMatch[1].trim();
      expected = waitForMatch[2].trim();
      actual = 'timeout';
    }
  }

  // Extract locator from the message
  if (cleanMessage.includes('Locator:')) {
    const locatorMatch = cleanMessage.match(/Locator:\s*(.+?)(?:\n|$)/);
    if (locatorMatch) {
      locator = locatorMatch[1].trim();
    }
  }

  return {
    matcher,
    expected,
    actual,
    locator,
    location: {
      file: error.location?.file || '',
      line: error.location?.line || 0,
      column: error.location?.column || 0,
    },
    message: cleanMessage.split('\n\n')[0].replace('Error: ', ''),
    snippet: error.snippet
      ? error.snippet
          .split('\n')
          .filter((line: string) => line.trim())
          // biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI escape codes are intentional
          .map((line: string) => line.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, ''))
      : [],
  };
}
