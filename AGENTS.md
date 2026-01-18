# Agent Development Guide

Non-obvious constraints and gotchas for AI agents working on this codebase.

## Critical Gotchas

### Handler Ordering

In `src/main.ts`, `CustomHandler` must be last in the handlers array:

```typescript
const handlers: EventHandler[] = [
  new WorkflowHandler(),
  new SecurityHandler(),
  new DeploymentHandler(),
  new PRHandler(),
  new CustomHandler(), // ⚠️ MUST BE LAST - matches everything
];
```

**Why:** First matching handler processes the event. `CustomHandler` is a catch-all.

### Commit dist/ Directory

The `dist/index.js` bundle must be committed to version control.

**Why:** GitHub Actions run pre-built artifacts. They don't execute build steps.

**Workflow:** After changing `src/`, run `npm run bundle` and commit both `src/` and `dist/`.
whi
## Common Mistakes

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Missing `.js` in import | Runtime error: "Cannot find module" | Add `.js` extension |
| Using `jest` instead of `vi` | Import error or undefined | Import from `vitest` |
| Changing handler order | Wrong handler processes event | Keep `CustomHandler` last |
| Not rebuilding dist/ | Action fails in GitHub, works locally | Run `npm run bundle`, commit dist/ |

## Non-Obvious Patterns

### Entry Point Split

`src/index.ts` calls `src/main.ts`:

```typescript
// index.ts - minimal, just triggers execution
import { run } from "./main.js";
run();

// main.ts - exports function for testing
export async function run(): Promise<void> {
  // All action logic here
}
```

**Purpose:** Allows `main.ts` to be imported in tests without executing.

### Integration Tests Skip Gracefully

`__tests__/incident-api.test.ts` skips (not fails) when `INCIDENT_TEST_API_KEY` is unset. This is intentional - allows CI/local runs without credentials.

## Before Completing Work

Run `npm run all` - this is the full validation pipeline. All steps must pass.
