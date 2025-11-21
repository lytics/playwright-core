---
"@lytics/playwright-adapters-internal": minor
"@lytics/playwright-journey": patch
---

Publish internal packages as public on npm and hide internal schema details

- Make FirestoreAdapter collections required (no defaults) to hide internal schema
- Update packages to publish to npm as public instead of GitHub Packages
- Remove GitHub Packages authentication from release workflow
- Update documentation to require users to configure their own collection names

