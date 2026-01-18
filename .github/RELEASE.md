# Release Process

This document describes how to create a new release of the incident.io GitHub
Action.

## Overview

This project uses a hybrid release process:

- **Changelog Generation**: Automated per PR using Claude API
- **Release Creation**: Manual workflow triggered by maintainers

## Version Strategy

### Version Numbering

We follow [Semantic Versioning](https://semver.org/):

- **MAJOR** (x.0.0): Breaking changes, incompatible API changes
- **MINOR** (0.x.0): New features, backward-compatible functionality
- **PATCH** (0.0.x): bugfixes, backward-compatible fixes

### Version Tags

Each release creates three types of Git tags:

- **Specific version**: `v1.2.3` - Immutable, points to exact release
- **Minor version**: `v1.2` - Moves with patch releases (v1.2.0 → v1.2.1)
- **Major version**: `v1` - Moves with minor/patch releases (v1.0.0 → v1.1.0 →
  v1.2.0)

**Recommendation for users:**

- **Production**: Use major version tag (`@v1`) for latest stable within major
  version
- **Conservative**: Use minor version tag (`@v1.0`) for latest patch within
  minor version
- **Locked**: Use specific version (`@v1.0.0`) to prevent any automatic updates

### Current Version

- **Status**: Beta/Preview (v0.x.x)
- **Stability**: Functional but API may change before v1.0.0
- **Breaking Changes**: Allowed in minor version bumps (v0.1.0 → v0.2.0)

When we reach v1.0.0, breaking changes will require a major version bump.

## Changelog Process

### Per-PR Changelog Generation

Changelogs are automatically generated and committed to PRs before merge.

**Workflow:**

1. When a PR is ready, add the label `ready-for-changelog`
2. GitHub Action runs and calls Claude API to generate changelog entry
3. Entry is committed to `CHANGELOG.md` under "Unreleased" section
4. Maintainer reviews the generated entry along with code changes
5. Edit the entry if needed (directly in CHANGELOG.md)
6. Merge PR - the changelog entry goes into `main`

**Manual Trigger:**

- Can also manually trigger via GitHub Actions UI: Actions → Generate Changelog
  Entry → Run workflow → Select PR

**Generated Entry Format:**

```markdown
### Added

- Description of new feature (PR #123)

### Fixed

- Description of bug fix (PR #124)
```

### Tips for Good Changelogs

**DO:**

- Focus on user-facing changes
- Use present tense ("Add feature" not "Added feature")
- Be concise but descriptive
- Include context when needed

**DON'T:**

- Describe implementation details
- Include internal refactoring that doesn't affect users
- Use developer jargon without explanation

## Creating a Release

### Prerequisites

Before creating a release:

1. **All PRs merged** - Ensure all intended changes are in `main`
2. **Tests passing** - CI must be green (unit tests, end-to-end tests,
   check-dist)
3. **CHANGELOG.md populated** - "Unreleased" section has all PR entries
4. **Review changelog** - Read through and edit entries if needed
5. **API Key configured** - `ANTHROPIC_API_KEY` secret exists (for future PR
   changelog generation)

### Release Workflow

**Step 1: Trigger the Release Workflow**

1. Go to [Actions → Release](../../actions/workflows/release.yml)
2. Click "Run workflow"
3. Select inputs:
   - **Branch**: `main` (default)
   - **Version bump type**: Choose `patch`, `minor`, or `major`
     - OR provide **Explicit version** (e.g., `0.2.0`) to override
   - **Prerelease**: Check if this is a pre-release/beta

**Step 2: Workflow Executes**

The workflow automatically:

1. ✅ Runs full validation (`npm run all`)
2. ✅ Bumps version in `package.json`
3. ✅ Rebuilds `dist/index.js`
4. ✅ Finalizes `CHANGELOG.md` (moves "Unreleased" → versioned section)
5. ✅ Creates commit: "Release vX.Y.Z"
6. ✅ Creates Git tags: `vX.Y.Z`, `vX.Y`, `vX`
7. ✅ Pushes commit and tags to GitHub
8. ✅ Creates GitHub Release with changelog

**Step 3: Verify the Release**

After workflow completes:

1. **Check tags exist**:

   ```bash
   git fetch --tags
   git tag -l "v*"
   # Should show: v0.1.0, v0.1, v0
   ```

2. **Check GitHub Release**:
   - Go to [Releases](../../releases)
   - Verify release exists with correct version
   - Verify changelog content is correct
   - Check "prerelease" flag if applicable

3. **Test the action**:

   ```yaml
   uses: incident-io/github-action@v0
   with:
     api-key: ${{ secrets.INCIDENT_IO_API_KEY }}
     # ... other inputs
   ```

4. **Verify dist/ matches**:
   - Checkout the release tag
   - Ensure `dist/index.js` exists and is correct

## Version Bump Decision Matrix

| Change Type            | Example                          | Version Bump              | Notes                                |
| ---------------------- | -------------------------------- | ------------------------- | ------------------------------------ |
| **Breaking change**    | Remove input, change behavior    | **Major** (1.0.0 → 2.0.0) | Requires users to update workflows   |
| **New feature**        | Add input, new event handler     | **Minor** (1.0.0 → 1.1.0) | Backward-compatible addition         |
| **Bugfix**             | Fix template rendering           | **Patch** (1.0.0 → 1.0.1) | Backward-compatible fix              |
| **Documentation only** | Update readme                    | **No release**            | Push directly to main                |
| **Internal refactor**  | Code cleanup, no behavior change | **Patch** (optional)      | Consider bundling with other changes |

### Special Cases for v0.x.x (Pre-v1.0.0)

While in beta (v0.x.x):

- **Breaking changes** → **Minor** bump (v0.1.0 → v0.2.0)
- **New features** → **Minor** bump (v0.1.0 → v0.2.0)
- **Bugfixes** → **Patch** bump (v0.1.0 → v0.1.1)

This follows the convention that v0.x.x is unstable and breaking changes are
expected.

## Rollback Strategy

If a release has critical bugs:

### Immediate Mitigation

Move the major version tag back to the previous stable release:

```bash
# Find the previous stable version
git tag -l "v0.*"

# Move v0 tag back (example: back to v0.1.0)
git tag -fa v0 v0.1.0 -m "Rollback v0 to v0.1.0 due to critical bug in v0.2.0"
git push origin v0 --force

# Also move minor tag if needed
git tag -fa v0.1 v0.1.0 -m "Rollback v0.1"
git push origin v0.1 --force
```

Mark the broken release as broken in GitHub:

- Edit the release on GitHub
- Update title: "v0.2.0 (BROKEN - Do not use)"
- Update description to explain the issue

### Proper Fix

1. Fix the bug in a new PR
2. Get changelog entry generated for the PR
3. Merge PR to `main`
4. Create new release (e.g., v0.2.1 if bug was in v0.2.0)
5. Major version tag (`v0`) will automatically move to new release

## Troubleshooting

### Workflow fails at "Run full validation"

**Cause**: Tests, linting, or build failed.

**Solution**:

1. Check workflow logs for specific failure
2. Run `npm run all` locally to reproduce
3. Fix issues in a new PR
4. Merge fix, then retry release

### Workflow fails at "Verify dist/ is up to date"

**Cause**: `dist/index.js` changed during `npm run bundle` but wasn't committed.

**Solution**:

1. This should not happen if check-dist.yml passed on `main`
2. Run `npm run bundle` locally
3. Commit changes to `dist/`
4. Push to `main`
5. Retry release

### Workflow fails at "Push commits and tags"

**Cause**: Branch protection rules or insufficient permissions.

**Solution**:

1. Check branch protection settings for `main`
2. Ensure GitHub Actions bot can push to main
3. Verify `contents: write` permission in workflow

### GitHub Release not created

**Cause**: `gh` CLI authentication failed or release already exists.

**Solution**:

1. Check workflow logs for `gh release create` error
2. If release exists, delete it and retry
3. If auth failed, check `GITHUB_TOKEN` permissions

### Tags not visible in GitHub

**Cause**: Tags pushed but not showing in UI.

**Solution**:

1. Refresh GitHub tags page
2. Check locally: `git fetch --tags && git tag -l`
3. If missing, re-run workflow

## Security Considerations

### API Keys

- `ANTHROPIC_API_KEY`: Required for PR changelog generation
  - Add as repository secret: Settings → Secrets → Actions → New repository
    secret
  - Key should have appropriate spending limits
  - Rotate periodically

- `GITHUB_TOKEN`: Automatically provided by GitHub Actions
  - No manual configuration needed
  - Permissions controlled via workflow `permissions` key

### Branch Protection

Recommended settings for `main` branch:

- ✅ Require pull request reviews before merging
- ✅ Require status checks to pass (unit-tests, e2e-tests, check-dist)
- ✅ Allow GitHub Actions bot to push (needed for release workflow)
- ✅ Require linear history (optional, keeps history clean)

## Future Enhancements

Potential improvements to consider:

- **Automatic releases**: Trigger releases automatically on merge to `main`
  using conventional commits
- **Release notes templates**: Standardized format for different release types
- **Slack/Discord notifications**: Alert team when releases are created
- **Beta/RC channels**: Support prerelease channels for testing
- **Automated testing post-release**: Run end-to-end tests against released
  version

## Questions?

If you encounter issues not covered here:

1. Check [GitHub Actions logs](../../actions)
2. Review [CONTRIBUTING.md](../CONTRIBUTING.md)
3. Open an issue with the `release` label
