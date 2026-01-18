# incident.io Alert Dispatcher

![Linter](https://github.com/incident-io/github-action/actions/workflows/linter.yml/badge.svg)
![CI](https://github.com/incident-io/github-action/actions/workflows/ci.yml/badge.svg)
![Check dist/](https://github.com/incident-io/github-action/actions/workflows/check-dist.yml/badge.svg)
![CodeQL](https://github.com/incident-io/github-action/actions/workflows/codeql-analysis.yml/badge.svg)

Automatically create incident.io alerts from your GitHub workflows. Get notified about failures, security vulnerabilities, deployment issues, and critical events - all integrated with your incident response process.

## When to Use This Action

This action is ideal for teams who:

- **Use incident.io for incident management** and want GitHub events to flow into their incident workflow
- **Need reliable alerting** for production-critical CI/CD pipelines
- **Want centralized incident tracking** across multiple repositories and services
- **Require custom alert routing** based on severity, repository, or event type
- **Need audit trails** of deployment failures and security events

## Quick Start

1. Get your [incident.io API key](https://app.incident.io/settings/api-keys)
2. Add it as a GitHub secret: `Settings → Secrets → Actions → New secret` named `INCIDENT_API_KEY`
3. Add this workflow to `.github/workflows/alert-on-failure.yml`:

```yaml
name: Alert on Failure

on:
  workflow_run:
    workflows: ["CI", "Deploy"]  # Monitor these workflows
    types: [completed]

jobs:
  alert:
    if: ${{ github.event.workflow_run.conclusion == 'failure' }}
    runs-on: ubuntu-latest
    steps:
      - uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "{{workflow}} failed in {{repo}}"
          alert-description: |
            Workflow **{{workflow}}** failed on branch `{{ref}}`.

            - Triggered by: {{actor}}
            - Run: #{{runNumber}}
            - Commit: {{sha}}

            [View Run](https://github.com/{{repo}}/actions/runs/{{runId}})
          severity: "error"
```

That's it! Failed workflows will now create alerts in incident.io.

## Use Cases & Examples

### 1. Production Deployment Failures

**Scenario:** You deploy to production multiple times per day. When deployments fail, you need immediate alerts to minimize downtime.

```yaml
name: Alert on Deployment Failure

on:
  deployment_status:

jobs:
  alert:
    # Only alert on production failures
    if: |
      github.event.deployment_status.state == 'failure' &&
      github.event.deployment_status.environment == 'production'
    runs-on: ubuntu-latest

    steps:
      - uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "Production deployment failed for {{repo}}"
          alert-description: |
            🚨 Production deployment has failed and requires immediate attention.

            **Environment:** {{environment}}
            **Status:** {{deploymentState}}
            **Deployed by:** {{actor}}
            **Branch:** {{ref}}
            **Commit:** {{sha}}

            [View Deployment]({{deploymentUrl}})
          severity: "critical"
          trigger-type: "deployment"

          # Prevent duplicate alerts for the same deployment
          deduplication-key: "deploy-{{repo}}-{{environment}}-{{sha}}"

          # Only alert on production, ignore staging
          event-filters: |
            {
              "branches": ["main"]
            }

          # Metadata for catalog mapping and routing
          custom-fields: |
            {
              "service": "payment-api",
              "team": "payments-team",
              "environment": "production",
              "deployment_id": "${{ github.run_id }}",
              "deployed_by": "${{ github.actor }}"
            }
```

**Why this works:**
- Critical severity ensures high-priority paging
- Deduplication prevents alert spam from retries
- Branch filtering ensures only production failures alert
- **Custom fields enable incident.io to route to the payments team via catalog lookup**

### 2. Security Vulnerability Detection

**Scenario:** Your security team needs immediate alerts for high-severity vulnerabilities discovered by Dependabot or code scanning.

```yaml
name: Alert on Security Issues

on:
  # Dependabot alerts
  dependabot_alert:
    types: [created]

  # Code scanning (CodeQL, etc.)
  code_scanning_alert:
    types: [created, reopened]

  # Secret leaks
  secret_scanning_alert:
    types: [created]

jobs:
  security-alert:
    runs-on: ubuntu-latest

    steps:
      - uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "Security issue detected: {{alertType}} in {{repo}}"
          alert-description: |
            **Alert Type:** {{alertType}}
            **Severity:** {{alertSeverity}}
            **Repository:** {{repo}}
            **Detected by:** GitHub Security

            {{#alertUrl}}
            [View Alert Details]({{alertUrl}})
            {{/alertUrl}}

            **Action Required:**
            - Review the vulnerability details
            - Assess impact on production systems
            - Create remediation plan

          trigger-type: "security"

          # Map GitHub severities to your incident.io severity levels
          severity-mapping: |
            {
              "critical": "SEV1",
              "high": "SEV2",
              "moderate": "SEV3",
              "low": "SEV4"
            }

          # Only alert on critical/high severity
          event-filters: |
            {
              "severities": ["critical", "high"]
            }
```

**Why this works:**
- Catches vulnerabilities from multiple sources (Dependabot, CodeQL, secrets)
- Severity mapping aligns with your organization's incident response levels
- Filters ensure only actionable high-severity issues create alerts

### 3. Critical Pull Request Notifications

**Scenario:** PRs labeled "critical" or "hotfix" need immediate review to unblock production issues.

```yaml
name: Alert on Critical PRs

on:
  pull_request:
    types: [opened, labeled, ready_for_review]

jobs:
  critical-pr-alert:
    # Alert when PR is labeled as critical or hotfix
    if: |
      contains(github.event.pull_request.labels.*.name, 'critical') ||
      contains(github.event.pull_request.labels.*.name, 'hotfix')

    runs-on: ubuntu-latest

    steps:
      - uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "Critical PR requires review: {{prTitle}}"
          alert-description: |
            A critical pull request needs immediate review to unblock production work.

            **PR:** [#{{prNumber}}]({{prUrl}}) - {{prTitle}}
            **Author:** {{actor}}
            **Labels:** {{labels}}
            **Status:** {{prState}}

            **Why this is critical:**
            This PR is blocking production work or contains a hotfix for a live issue.
            Please review within 1 hour.

          severity: "error"
          trigger-type: "pr"

          # Include PR metadata in incident.io
          custom-fields: |
            {
              "pr_number": "${{ github.event.pull_request.number }}",
              "pr_url": "${{ github.event.pull_request.html_url }}",
              "author": "${{ github.event.pull_request.user.login }}"
            }
```

**Why this works:**
- Alerts only on labeled critical PRs, not all PRs
- Provides context for why immediate review is needed
- Links directly to the PR for quick action

### 4. CI Pipeline Health Monitoring

**Scenario:** Monitor flaky tests and consistently failing builds across your organization.

```yaml
name: Monitor CI Health

on:
  workflow_run:
    workflows: ["CI"]
    types: [completed]

jobs:
  ci-health:
    if: ${{ github.event.workflow_run.conclusion == 'failure' }}
    runs-on: ubuntu-latest

    steps:
      - uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "CI failing on {{repo}} ({{ref}})"
          alert-description: |
            CI pipeline is failing on `{{ref}}` branch.

            **Workflow:** {{workflow}}
            **Run:** [#{{runNumber}}](https://github.com/{{repo}}/actions/runs/{{runId}})
            **Triggered by:** {{actor}}
            **Commit:** [{{sha}}](https://github.com/{{repo}}/commit/{{sha}})

            **Impact:**
            - Blocks merging to {{ref}}
            - May indicate flaky tests or real issues
            - {{runNumber}} consecutive runs

          severity: "warning"

          # Alert only on main/production branches
          event-filters: |
            {
              "branches": ["main", "production", "release/*"]
            }

          # Deduplicate by branch to track ongoing issues
          deduplication-key: "ci-failure-{{repo}}-{{ref}}"

          # Track build metadata
          custom-fields: |
            {
              "run_number": "${{ github.event.workflow_run.run_number }}",
              "run_attempt": "${{ github.event.workflow_run.run_attempt }}",
              "workflow_id": "${{ github.event.workflow_run.id }}"
            }
```

**Why this works:**
- Deduplication tracks ongoing failures per branch
- Branch filtering prevents alert spam from feature branches
- Metadata helps identify patterns (flaky vs real failures)

### 5. Custom Business Events

**Scenario:** Alert when business-critical thresholds are crossed (e.g., database backup failures, data quality checks, SLA breaches).

```yaml
name: Data Quality Check

on:
  schedule:
    - cron: "0 */6 * * *"  # Every 6 hours
  workflow_dispatch:

jobs:
  check-data-quality:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Run Data Quality Checks
        id: quality-check
        run: |
          # Your data quality check script
          ./scripts/check-data-quality.sh
          echo "errors=$?" >> $GITHUB_OUTPUT
          echo "warning_count=$(cat warnings.txt | wc -l)" >> $GITHUB_OUTPUT

      - name: Alert on Quality Issues
        if: steps.quality-check.outputs.errors != '0'
        uses: incident-io/github-action@v1
        with:
          incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
          alert-title: "Data quality check failed - {{customCheck}}"
          alert-description: |
            Automated data quality checks have detected issues in production data.

            **Check Type:** {{customCheck}}
            **Severity:** {{customSeverity}}
            **Warning Count:** {{warningCount}}
            **Repository:** {{repo}}

            **Action Required:**
            1. Review data quality report
            2. Identify root cause
            3. Implement fixes
            4. Re-run validation

          severity: "error"
          trigger-type: "custom"

          # Pass custom context
          template-variables: |
            {
              "customCheck": "Production Database Integrity",
              "customSeverity": "High",
              "warningCount": "${{ steps.quality-check.outputs.warning_count }}"
            }

          custom-fields: |
            {
              "check_type": "data_quality",
              "warning_count": ${{ steps.quality-check.outputs.warning_count }},
              "run_time": "${{ github.event.repository.updated_at }}"
            }
```

**Why this works:**
- Integrates custom business logic with incident management
- Template variables allow dynamic alert content
- Custom fields enable filtering and analysis in incident.io

## Configuration Reference

### Inputs

| Input | Description | Required | Default |
|-------|-------------|----------|---------|
| `incident-api-key` | incident.io API key ([get one here](https://app.incident.io/settings/api-keys)) | Yes | |
| `alert-title` | Alert title (supports [template variables](#template-variables)) | Yes | |
| `alert-description` | Alert description with details (supports [template variables](#template-variables) and Markdown) | No | `""` |
| `severity` | Severity level: `info`, `warning`, `error`, `critical` | No | `info` |
| `trigger-type` | Event type: `auto`, `workflow`, `security`, `deployment`, `pr`, `custom` | No | `auto` |
| `custom-fields` | **JSON object with metadata for catalog mapping, routing, and filtering** (see [Custom Fields](#custom-fields-metadata)) | No | `{}` |
| `severity-mapping` | JSON object mapping GitHub severities to incident.io severity IDs | No | `{}` |
| `deduplication-key` | Unique key to prevent duplicate alerts (supports [template variables](#template-variables)) | No | `""` |
| `event-filters` | JSON object to filter which events create alerts (see [Event Filtering](#event-filtering)) | No | `{}` |
| `template-variables` | JSON object with custom variables for templates | No | `{}` |

### Outputs

| Output | Description |
|--------|-------------|
| `alert-id` | Unique ID of the created alert in incident.io |
| `alert-url` | Direct URL to view the alert in incident.io dashboard |
| `alert-status` | Status: `success` (alert created), `skipped` (filtered out), or `failed` (error occurred) |

Use outputs in subsequent steps:

```yaml
- uses: incident-io/github-action@v1
  id: alert
  with:
    incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
    alert-title: "Test alert"

- name: Comment on PR with alert
  if: steps.alert.outputs.alert-status == 'success'
  uses: actions/github-script@v7
  with:
    script: |
      github.rest.issues.createComment({
        issue_number: context.issue.number,
        owner: context.repo.owner,
        repo: context.repo.repo,
        body: `Alert created: ${{ steps.alert.outputs.alert-url }}`
      })
```

## Template Variables

Make your alerts dynamic using Mustache-style templates:

### Common Variables

Available in all alert types:

| Variable | Description | Example |
|----------|-------------|---------|
| `{{repo}}` | Repository name | `incident-io/github-action` |
| `{{owner}}` | Repository owner | `incident-io` |
| `{{actor}}` | User who triggered the event | `octocat` |
| `{{event}}` | GitHub event type | `push`, `pull_request` |
| `{{severity}}` | Alert severity | `critical` |
| `{{ref}}` | Git reference (branch/tag) | `refs/heads/main` |
| `{{sha}}` | Commit SHA | `abc123def456` |
| `{{workflow}}` | Workflow name | `CI` |
| `{{job}}` | Job name | `build` |
| `{{runId}}` | Workflow run ID | `12345` |
| `{{runNumber}}` | Workflow run number | `42` |

### Security-Specific Variables

Available when `trigger-type: "security"`:

| Variable | Description |
|----------|-------------|
| `{{alertType}}` | Type of security alert (e.g., "Dependabot Alert") |
| `{{alertSeverity}}` | Severity from security scanner |
| `{{alertState}}` | Alert state (open/closed) |
| `{{alertUrl}}` | URL to view the security alert |

### Deployment-Specific Variables

Available when `trigger-type: "deployment"`:

| Variable | Description |
|----------|-------------|
| `{{environment}}` | Deployment environment (e.g., "production") |
| `{{deploymentState}}` | State (success/failure/pending) |
| `{{deploymentUrl}}` | URL to deployment details |

### PR-Specific Variables

Available when `trigger-type: "pr"`:

| Variable | Description |
|----------|-------------|
| `{{prNumber}}` | Pull request number |
| `{{prTitle}}` | Pull request title |
| `{{prState}}` | PR state (open/closed/merged) |
| `{{prUrl}}` | URL to pull request |
| `{{prAction}}` | Action that triggered the event |
| `{{labels}}` | Comma-separated list of PR labels |

### Custom Variables

Add your own variables with `template-variables`:

```yaml
- uses: incident-io/github-action@v1
  with:
    incident-api-key: ${{ secrets.INCIDENT_API_KEY }}
    alert-title: "{{environment}} deployment of {{service}} failed"
    template-variables: |
      {
        "environment": "production",
        "service": "api-gateway",
        "oncall": "@platform-team"
      }
```

## Advanced Features

### Event Filtering

Prevent alert noise by filtering which events create alerts:

```yaml
event-filters: |
  {
    "branches": ["main", "production"],       # Only these branches
    "severities": ["critical", "high"],       # Only these severities
    "labels": ["production", "critical"],     # Only PRs with these labels
    "events": ["push", "deployment_status"]   # Only these event types
  }
```

**How it works:**
- All specified filters must match (AND logic)
- Arrays use OR logic (any match succeeds)
- Empty/omitted filters don't restrict

### Severity Mapping

Map GitHub's severities to your organization's incident.io severity levels:

```yaml
severity-mapping: |
  {
    "critical": "01ABCDEF-1234-5678-90AB-CDEFGHIJK123",
    "high": "01ABCDEF-1234-5678-90AB-CDEFGHIJK456",
    "medium": "SEV3",
    "low": "SEV4"
  }
```

**Where to find severity IDs:**
1. Go to [incident.io dashboard](https://app.incident.io)
2. Settings → Severities
3. Copy the ID or use the slug (e.g., "SEV1")

### Deduplication

Prevent multiple alerts for the same issue:

```yaml
deduplication-key: "{{repo}}-{{workflow}}-{{ref}}"
```

**How it works:**
- Alerts with the same deduplication key are grouped
- incident.io won't create duplicate incidents
- Use variables to identify unique issues

**Common patterns:**
- Per-workflow: `"{{workflow}}-{{ref}}"`
- Per-deployment: `"deploy-{{environment}}-{{sha}}"`
- Per-security-issue: `"security-{{alertType}}-{{repo}}"`

### Custom Fields (Metadata)

Send structured metadata to incident.io as key-value pairs. This is critical for:
- **Catalog mapping** - Link alerts to services, teams, and resources in your incident.io catalog
- **Workflow routing** - Route alerts to the right team based on service, environment, or severity
- **Dashboard filtering** - Query and filter incidents by metadata fields
- **Runbook automation** - Trigger automated responses based on metadata values

**Example: Service Catalog Mapping**

```yaml
custom-fields: |
  {
    "service": "payment-api",
    "team": "payments-team",
    "environment": "production",
    "region": "us-east-1",
    "version": "v2.3.1",
    "severity_level": "SEV1"
  }
```

**Example: Multi-Service System**

```yaml
custom-fields: |
  {
    "affected_services": ["api-gateway", "auth-service", "payment-processor"],
    "incident_category": "infrastructure",
    "customer_impact": "high",
    "estimated_affected_users": 15000
  }
```

**Example: Deployment Tracking**

```yaml
custom-fields: |
  {
    "deployment_id": "${{ github.run_id }}",
    "deployed_by": "${{ github.actor }}",
    "deployment_environment": "production",
    "release_version": "${{ github.ref_name }}",
    "rollback_available": true
  }
```

These fields appear in incident.io and enable:
- Automatic routing to owning teams via catalog lookups
- Service dependency mapping for impact analysis
- Custom dashboards and reporting
- Integration with external tools (PagerDuty, Slack, etc.)

## Troubleshooting

### Alerts not appearing in incident.io

**Check:**
1. API key is correct and has permissions to create alerts
2. Alert isn't being filtered out by `event-filters`
3. Check action output logs for error messages
4. Verify `alert-status` output is `success` not `skipped` or `failed`

**Common causes:**
- Event filters are too restrictive
- API key stored in wrong secret name
- Network issues (check GitHub Actions logs)

### Too many duplicate alerts

**Solution:** Add deduplication:

```yaml
deduplication-key: "{{repo}}-{{workflow}}-{{ref}}"
```

### Alerts triggering for wrong events

**Solution:** Add event filters:

```yaml
event-filters: |
  {
    "branches": ["main"],
    "severities": ["critical", "high"]
  }
```

### Template variables not rendering

**Check:**
- Variable names are spelled correctly (case-sensitive)
- Variable is available for your `trigger-type`
- Mustache syntax is correct: `{{variable}}` not `${variable}`

### Rate limiting

incident.io has rate limits (1200 requests/minute). The action automatically retries with exponential backoff. If you consistently hit limits:

1. Increase deduplication (reduce unique alerts)
2. Add more restrictive event filters
3. Contact incident.io support to increase limits

## Best Practices

### 1. Use Severity Appropriately

- `critical` - Production down, data loss, security breach
- `error` - Feature broken, deployment failed, high-severity security issue
- `warning` - Flaky tests, degraded performance, medium-severity issues
- `info` - Successful deployments, informational events

### 2. Implement Deduplication

Always use deduplication keys to prevent alert storms:

```yaml
deduplication-key: "{{repo}}-{{workflow}}-{{ref}}"
```

### 3. Filter Events

Don't alert on everything - use filters to focus on actionable events:

```yaml
event-filters: |
  {
    "branches": ["main", "production"],
    "severities": ["critical", "high"]
  }
```

### 4. Provide Context

Include actionable information in descriptions:

```yaml
alert-description: |
  **What happened:** Deployment to production failed
  **Impact:** API is unavailable
  **Next steps:** Check deployment logs at {{deploymentUrl}}
  **Runbook:** https://wiki.company.com/runbooks/deployment-failure
```

### 5. Test Your Configuration

Use `workflow_dispatch` to manually trigger workflows and test alert configuration before relying on them in production.

## Development

See [AGENTS.md](./AGENTS.md) for development guidelines and architecture notes.

### Quick Commands

```bash
npm install          # Install dependencies
npm test            # Run tests (109 tests)
npm run lint        # Check code quality
npm run bundle      # Build for distribution
npm run all         # Run full validation pipeline
```

## Support

- **Issues:** [GitHub Issues](https://github.com/incident-io/github-action/issues)
- **API Docs:** [incident.io API](https://api-docs.incident.io)
- **incident.io Support:** [support@incident.io](mailto:support@incident.io)

## License

MIT © incident.io
