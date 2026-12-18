<!-- sdlc:requires {} -->
# Default review checklist

Used when the repo has no coding standards of its own.

## Correctness
- Each claimed AC is met and has a test that fails without the change
- Errors handled at boundaries; no swallowed exceptions
- Null/empty/large input, time zones, concurrency where relevant

## Tests
- Assertions check behaviour, not implementation details
- No skipped, deleted or weakened tests; no sleeps for timing
- Test names state the behaviour

## Security
- No secrets, keys or tokens in code, tests or config
- Input validated where it enters the system; output encoded where it leaves
- AuthZ checked on every new endpoint/action
- Parameterised queries; no shell/HTML injection paths
- New dependencies: maintained, pinned, licence compatible

## Design and scope
- Matches design.md and ADRs; deviations called out
- Only the ticket's scope; follow-ups noted, not done

## Operability
- Logs useful and free of personal data
- Config and environment-specific values externalised
- Migrations reversible; deploy impact described in the PR

## Readability
- Names say what things are; functions do one thing
- Matches the surrounding code's style
