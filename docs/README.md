# Team & agent docs

Internal notes for people (and agents) working on Olympus Dominoes web.
Player-facing product copy lives in the in-app changelog, not here.

| Doc | What it is |
|-----|------------|
| [testing.md](testing.md) | Unit-test catalog: what each suite protects, when to update it |
| [joses-coefficient.md](joses-coefficient.md) | Jose's Coefficient formula, calibration, worked examples |
| [imports-and-datasets.md](imports-and-datasets.md) | CSV export schema, `db_meta`, localStorage dataset keys |
| [ably-token.md](ably-token.md) | Online multiplayer token endpoint: contract, Ably setup, Free-package limits |

Keep formula and schema docs in sync with `lib/analytics/` and the mobile app
(`olympus-dominoes-app`). The product README is the map of stack, routes, and
folders; these files stay formula / schema / test catalog.
