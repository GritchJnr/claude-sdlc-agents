<!-- sdlc:requires {"headings":["## AC → design map"],"tables":[["AC","Satisfied by","How it will be tested"]]} -->
# Design: <Feature title>

Spec: `spec.md` · ADRs: <links> · Epic: #<n>

## Overview
<3–5 sentences: the approach and why.>

## Context
<Detected stack, relevant existing components, constraints from the spec.>

## Components
| Component | New/changed | Responsibility |
|---|---|---|

## Data
<Entities, schema changes, migrations (and how to reverse them), data sensitivity.>

## Interfaces
<APIs, events, UI routes, config — signatures and contracts, not code.>

## AC → design map
| AC | Satisfied by | How it will be tested |
|---|---|---|

## Security
<AuthN/Z, input validation, secrets handling, threats considered.>

## Deployment and operations
<Pipeline changes, environments, feature flags, monitoring/logging, rollback.>

## Test strategy
<Unit / integration / e2e split, test data, what needs a manual check.>

## Decisions
| ADR | Decision |
|---|---|

## Alternatives considered
<Brief, with why rejected.>
