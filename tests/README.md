# Live API integration tests

Requires Node.js 18+ (built-in `node:test` and `fetch`) and a running, reachable
API. No packages are installed. Set the actual server origin and both path IDs:

```sh
API_ORIGIN='http://your-server:port' \
STUDENT_ID_1='your-first-id' STUDENT_ID_2='your-second-id' \
node --test tests/api.integration.test.mjs
```

The tests call `/API/{STUDENT_ID_1}/{STUDENT_ID_2}/...`; the origin must not
include a path. Missing configuration fails rather than silently passing.
Run against an isolated test database, not production. Each run registers two
uniquely named accounts; **they remain in the database** because the contract
does not provide an account deletion endpoint. The tests create and delete
their own resources, including best-effort cleanup on failures; cleanup errors
identify resources needing manual removal. No pre-existing resources are
intentionally modified. Interrupted runs or a server failure during creation
may leave test resources behind.

Optionally set `EXPIRED_TOKEN` to a genuinely expired bearer token for this
server to exercise expiry. Never paste a live token into a committed file.
Without it, that one case is explicitly skipped. The suite does not mint
tokens or alter server clocks. Integration results require the actual backend;
syntax checks alone do not verify its behavior.
