# Security Specification

## Data Invariants
- A valve cannot exist without a valid valveId.
- Valve details must be strings and bounded in size.

## The "Dirty Dozen" Payloads (Examples)
1. Missing valveId: `{ "bodySize": "...", ... }` -> Should fail create
2. Empty valveId: `{ "valveId": "", ... }` -> Should fail create
3. BodySize too big: `{ "bodySize": "....(long string)...", ... }` -> Should fail create/update
4. Malicious ID: `/valves/../../` -> Should fail (isValidId)
...

## Test Runner
(Would be `firestore.rules.test.ts`)
