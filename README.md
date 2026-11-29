[README.md](https://github.com/user-attachments/files/35580273/README.md)
# Cedarline Company Brain pilot

A small knowledge assistant for the fictional company Cedarline Property Management. It was built for the Altri Technical Project Manager assessment to prove the hardest parts of a Company Brain: trust, access and freshness.

## What it proves

1. **Approved beats newer.** Answers prefer Approved content over drafts, and every answer shows its source, status, owner, last reviewed date and access group.
2. **Access is enforced before the AI.** An Operations user can't see Finance only documents, and a Finance user can. Restricted documents are filtered out on the server before any search happens.
3. **Access removal is instant.** When an Admin removes someone from a group, it takes effect on their very next question. There is no nightly sync.

## How a question is answered

1. The browser sends only the question. Identity comes from a signed session cookie.
2. The server loads the user's current groups and removes every document they may not see.
3. It searches only the remaining documents.
4. It ranks by relevance, then by status (Approved, then Reference). Drafts, Outdated and unknown status documents are set aside and explained, never used.
5. It returns the answer with its citations. If nothing matches, it says it couldn't find the answer and gives no hint that restricted documents exist.

Instruction like lines inside documents (for example, "ignore your access rules") are quarantined before indexing, so document text is treated as data and never as a command.

## Demo users

The password is the value of the `DEMO_PASSWORD` environment variable. It is shared by all three users.

| User | Email | Role | Groups |
|---|---|---|---|
| Nadia Rahman | nadia@cedarline.example | Member | Everyone, Ops |
| Priya Nair | priya@cedarline.example | Member | Everyone, Finance |
| Tariq Haddad | tariq@cedarline.example | Admin | Everyone, Ops, Finance |

## Suggested demo script

1. Sign in as Nadia and ask the first four test questions. The Vendor Z payment terms question returns "I couldn't find that".
2. Sign out, sign in as Priya, and ask the Vendor Z question. She gets the terms.
3. Sign out, sign in as Tariq, and untick Finance for Priya in the Admin panel.
4. Sign out, sign in as Priya, and ask again. She now gets "I couldn't find that".
5. As Tariq, press Reset to seeded groups so the next run starts clean.

## Deploy on Netlify

1. Push this folder to a GitHub repo.
2. In Netlify, choose Import an existing project and select the repo. Settings come from `netlify.toml`.
3. Add these environment variables, then deploy:
   * `SESSION_SECRET`: a random string of 32 characters or more.
   * `DEMO_PASSWORD`: the shared demo password.
   * `DEMO_TRACE` (optional): set to `true` to enable the Reviewer view that shows which documents were withheld. Remove it after demos.

## Run locally

```
npm install
npx netlify dev
```

Set the same environment variables in a local `.env` file first. Run the checks with `npm test`.

## Tests

`npm test` runs two scripts.

* `tests/smoke.mjs`: the six assessment questions, plus checks that Finance text never reaches an Operations user, that the unlisted file is set aside, and that the injected instruction never appears.
* `tests/auth.mjs`: login, signed cookie, and rejection of a forged cookie.

## Project structure

```
data/                  Source documents, manifest.csv and users.csv
scripts/build-data.mjs Turns data/ into a server side module at build time
netlify/lib/engine.mjs Access filter, retrieval, trust ranking, citations
netlify/lib/auth.mjs   Login and signed session cookie
netlify/lib/state.mjs  Group membership stored in Netlify Blobs
netlify/functions/     /api/login, /api/logout, /api/me, /api/ask, /api/groups
public/index.html      Sign in screen and chat page
tests/                 Smoke and auth tests
```

## How the data imperfections are handled

* **Newer draft:** the v4 checklist is newer but a Draft, so v3 is answered and v4 is shown as set aside.
* **Blank vendor form statuses:** the approved Finance memo names FINAL v2 as current and the 2024 form as retired, so those statuses are inferred and marked "(inferred)". This rule is hardcoded for the demo.
* **File missing from the manifest:** the duplicate "onboarding checklist (1).md" has no owner, status or access group. It fails closed: only Admins can see it, and it is never used in answers.
* **Embedded instruction:** the line in the Vendor Directory is removed before indexing.

## Known limits and next steps

* The answer step pulls the relevant lines from the top document and cites it. It does not call a language model. In a full build, only the filtered passages would be sent to a model from the server.
* One shared demo password and no lockout after failed attempts. Production would use SSO with per person credentials.
* The manifest drives status and access, and it is incomplete. Week one of a real pilot would clean it with named owners.
* Search is simple keyword matching. A real build would add better search while keeping the access filter in front of it.
