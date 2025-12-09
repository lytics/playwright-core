# @lytics/playwright-journey

## 0.1.2

### Patch Changes

- Updated dependencies [5bc4bdb]
  - @lytics/playwright-annotations@0.2.0

## 0.1.1

### Patch Changes

- 7237ab4: Publish internal packages as public on npm and hide internal schema details

  - Make FirestoreAdapter collections required (no defaults) to hide internal schema
  - Update packages to publish to npm as public instead of GitHub Packages
  - Remove GitHub Packages authentication from release workflow
  - Update documentation to require users to configure their own collection names
