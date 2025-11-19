# AGENTS.md

Annotation-driven Playwright testing infrastructure for Lytics and Contentstack.

## Project Overview

A TypeScript monorepo providing reusable Playwright testing components built around **annotation-driven testing**. This enables teams to link tests to user journeys and business requirements for better observability, traceability, and test management.

**Tech Stack:**

- Package manager: pnpm 8.15.4
- Build system: Turborepo
- Linter/Formatter: Biome
- Testing: Vitest (run from root)
- CI/CD: GitHub Actions (separate CI and Release workflows)
- Versioning: Changesets
- Node.js: >= 22 (LTS)

## Repository Structure

```
packages/
├── annotations/          # Annotation framework (PUBLIC npm)
├── reporter/            # Core reporter (PUBLIC npm)
├── adapters/            # Generic adapters (PUBLIC npm)
├── adapters-internal/   # Firestore adapter (INTERNAL GitHub Packages)
└── journey/             # Journey tools (INTERNAL GitHub Packages)
```

### Package Details

| Package | Visibility | Purpose |
|---------|-----------|---------|
| `@lytics/playwright-annotations` | Public npm | Annotation framework with validation |
| `@lytics/playwright-reporter` | Public npm | Adapter-based reporter |
| `@lytics/playwright-adapters` | Public npm | Generic adapters (filesystem, Slack) |
| `@lytics/playwright-adapters-internal` | GitHub Packages | Firestore adapter (Lytics schema) |
| `@lytics/playwright-journey` | GitHub Packages | Journey-driven test generation |

## Setup Commands

```bash
# Install dependencies (required first step)
pnpm install

# Build all packages (required before typecheck)
pnpm build

# Lint all packages
pnpm lint

# Type check all packages (must run AFTER build)
pnpm typecheck

# Run all tests (runs from root using centralized vitest config)
pnpm test

# Watch mode for tests
pnpm test:watch

# Clean all build outputs
pnpm clean
```

## Development Workflow

### Working on a specific package

```bash
# Build a specific package
pnpm -F "@lytics/playwright-annotations" build

# Watch mode for development
pnpm -F "@lytics/playwright-annotations" dev

# Run tests for a specific package
cd packages/annotations && pnpm test:watch
```

### Important: Build Order

Packages with dependencies must be built in order. Turborepo handles this automatically:

- `@lytics/playwright-annotations` - No dependencies (builds first)
- `@lytics/playwright-reporter` - Depends on annotations
- `@lytics/playwright-adapters` - Depends on reporter, annotations
- `@lytics/playwright-adapters-internal` - Depends on reporter, annotations
- `@lytics/playwright-journey` - Depends on annotations

**Critical:** Always run `pnpm build` before `pnpm typecheck` because TypeScript needs the built `.d.ts` files from dependencies.

## Testing Instructions

Tests use Vitest with a centralized configuration at the root (`vitest.config.ts`).

- Test files: `**/*.test.ts` or `**/*.spec.ts` in `packages/*/src/`
- Run from root: `pnpm test` (NOT `turbo test`)
- The test script in root package.json runs `vitest run`

**When adding tests:**

1. Place test files next to source files: `src/myModule.test.ts`
2. Import from the source file: `import { MyClass } from './myModule'`
3. Run `pnpm test` from root to verify

## Code Style

- TypeScript strict mode enabled
- Biome handles linting and formatting (config in `biome.json`)
- Run `pnpm lint` to check, `pnpm format` to auto-fix
- Conventional Commits enforced via Commitlint

## Package Management

### Adding a New Package

1. Create directory: `packages/new-package/`
2. Add `package.json`:

```json
{
  "name": "@lytics/playwright-new-package",
  "version": "0.1.0",
  "private": false,
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "clean": "rm -rf dist"
  },
  "publishConfig": {
    "access": "public"
    // OR for internal packages:
    // "registry": "https://npm.pkg.github.com",
    // "access": "restricted"
  }
}
```

3. Add `tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

4. Create `src/index.ts`
5. Update root `tsconfig.json` paths
6. Update `vitest.config.ts` aliases
7. Run `pnpm install` to register the workspace

### Adding Dependencies Between Packages

Use workspace protocol in `package.json`:

```json
{
  "dependencies": {
    "@lytics/playwright-annotations": "workspace:*"
  }
}
```

## CI/CD Workflows

### CI Workflow (`.github/workflows/ci.yml`)

Runs on every push and PR:

```bash
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

### Release Workflow (`.github/workflows/release.yml`)

Triggered by Changesets bot when release PR is merged:

1. Builds packages
2. Publishes public packages to npm
3. Publishes internal packages to GitHub Packages

## Publishing

### Creating a Changeset

```bash
# Add a changeset
pnpm changeset

# Follow prompts:
# - Select packages to version
# - Choose version bump (major/minor/patch)
# - Write summary of changes
```

### Publishing Flow

1. Make changes to packages
2. Run `pnpm changeset` to document changes
3. Commit changeset files
4. Push to GitHub
5. Changesets bot creates a release PR
6. Merge release PR to publish

### Publishing Targets

**Public packages** → npm:
- `@lytics/playwright-annotations`
- `@lytics/playwright-reporter`
- `@lytics/playwright-adapters`

**Internal packages** → GitHub Packages:
- `@lytics/playwright-adapters-internal`
- `@lytics/playwright-journey`

## Package Architecture

### Annotations Package

Core annotation framework with:
- Generic `TestAnnotations` interface (extensible)
- Contentstack-specific `ContentstackAnnotations` schema
- Validation framework (`createValidator`, `validateContentstackAnnotations`)
- Helper functions (`pushAnnotations`, `pushSuiteAnnotation`, etc.)

### Reporter Package

Adapter-based reporter with:
- `CoreReporter` class
- `ResultAdapter` interface
- Pluggable storage backends

### Adapters Package

Generic storage adapters:
- `FilesystemAdapter` - Local JSON storage
- `SlackAdapter` - Slack notifications

### Adapters-Internal Package

Lytics-specific adapters:
- `FirestoreAdapter` - Firestore with Lytics schema

### Journey Package

Journey-driven testing tools:
- Test generation from journey metadata
- Journey validation
- Integration with Firestore journey data

## Common Tasks

### Run specific package tests
```bash
pnpm -F "@lytics/playwright-annotations" test
```

### Build specific package
```bash
pnpm -F "@lytics/playwright-annotations" build
```

### Run all tests in watch mode
```bash
pnpm test:watch
```

### Format all code
```bash
pnpm format
```

### Check for type errors
```bash
pnpm typecheck
```

## Troubleshooting

### Type errors after adding a dependency

Run `pnpm build` to generate `.d.ts` files before `pnpm typecheck`.

### Tests not running

- Verify test files match `**/*.test.ts` or `**/*.spec.ts`
- Check `vitest.config.ts` includes pattern
- Run `pnpm test` from root (not `turbo test`)

### Package not found

Run `pnpm install` after adding new packages to register workspaces.

## Publishing Checklist

Before publishing:

- [ ] All tests pass (`pnpm test`)
- [ ] No linting errors (`pnpm lint`)
- [ ] No type errors (`pnpm typecheck`)
- [ ] Build succeeds (`pnpm build`)
- [ ] Changeset created (`pnpm changeset`)
- [ ] README updated
- [ ] Examples validated

## Additional Resources

- [Changesets Documentation](https://github.com/changesets/changesets)
- [Turborepo Documentation](https://turbo.build/repo/docs)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [Vitest Documentation](https://vitest.dev/)
