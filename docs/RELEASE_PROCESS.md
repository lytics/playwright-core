# Release Process

This document explains how packages are released in this monorepo.

## Overview

This repository uses [Changesets](https://github.com/changesets/changesets) for version management and automated releases. Packages are published to different registries based on their configuration:

- **Public packages** → Published to [npm](https://www.npmjs.com/)
- **Internal packages** → Published to [GitHub Packages](https://github.com/features/packages)

## How Releases Work

### 1. Create a Changeset

After making changes and merging your PR:

```bash
pnpm changeset
```

Follow the prompts:
- Select which packages changed
- Choose version bump (patch/minor/major)
- Write a summary of changes

### 2. Commit and Push

```bash
git add .changeset/
git commit -m "chore: add changeset"
git push
```

### 3. Release PR Created

The Changesets bot automatically creates a PR titled "chore: release packages" with:
- Updated version numbers
- Updated changelogs
- List of packages to publish

### 4. Review and Merge

Review the version changes, then merge the PR. The release workflow will:
- Publish public packages to npm
- Publish internal packages to GitHub Packages
- Create GitHub Releases

## Package Configuration

### Public Packages (npm)

Packages without `publishConfig` are published to npm:

```json
{
  "name": "@lytics/playwright-annotations",
  "publishConfig": {
    "access": "public"
  }
}
```


## Versioning Guidelines

- **Patch** (`0.1.0` → `0.1.1`): Bug fixes, small improvements
- **Minor** (`0.1.0` → `0.2.0`): New features, backward compatible
- **Major** (`0.1.0` → `1.0.0`): Breaking changes

## Questions?

- See [Changesets documentation](https://github.com/changesets/changesets)
- Check the [Release workflow](.github/workflows/release.yml)
- Open an [issue](https://github.com/lytics/playwright-core/issues) for questions

