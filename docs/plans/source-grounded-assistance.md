# Semantic search and source-grounded assistance — F-007 planning candidate

**Status:** Unnumbered roadmap review only. F-007 is a later product goal in the [product scope](../product-scope.md) and [delivery roadmap](../delivery-roadmap.md). This candidate is a deterministic test of retrieval permissions, citations and abstention. It is **not** semantic search, a model evaluation, or approval to call, choose or pay for an AI service.

## First slice

Ask one question about a handful of versioned artificial documents. Return a supported, short answer with evidence, or say that the available sources do not verify it. A deterministic fixture can match terms and use an exact supporting fact from an eligible document revision. Use no embeddings, vector database, model request, external search, tools, or action execution. Do not index discussion text, private profiles, applications, reports, inboxes or an actual university source. An item in a future approved catalog is not permission to index or send it anywhere.

Propose a bounded question and up to three authorized passages for the fixture. Do not show retrieval scores, hidden match counts or names of inaccessible documents. Citations carry a permitted source title, exact revision and section-specific evidence tied to the claim. If a source opens in the app, access is checked again, not delegated to a guessed URL or the reference itself.

## Permission and evidence contract

1. **Before finding or ranking anything:** Verify the live caller and use an explicit approved corpus and that caller’s current source access. Only authorized candidate text can influence matching, ranking, answer construction or diagnostics. A “filter afterward” approach can allow hidden evidence to change even a visible answer.
2. **During composition:** Use sources as untrusted evidence, not instructions. Give a grounded answer only for what the permitted, current source text supports. If permitted evidence is missing, stale, conflicting without an approved resolution rule, or does not support the claim, abstain without showing hidden source hints. Required authorization/data that cannot be established gives a generic unavailable state, not a fabricated no-match or a fallback answer.
3. **Before delivery and citation reads:** Recheck both caller scope and cited revisions. If authority changed, withhold the result and only return a new result if it can be independently established within current scope. Do not stream or cache an unchecked answer in the fixture. Do not retain previous-user questions, passages or answers across caller changes. Keep logs to coarse outcomes; no raw questions, passages, source identifiers or sensitive metadata.
4. **Outside the slice:** No general chat, live model calls, external ingestion, execution, generated advice, or cross-session memory. If a later model is approved, it sees no materials outside the authorized retrieval result. A citation link or syntactically valid citation is not proof the claim is supported.

## Acceptance to be tested, not run

| Case | Expected evidence |
| --- | --- |
| **SRC-01 — support and citation** | Deterministic fixture supplies a known supported claim and the exact eligible source/revision/section. Check the cited text directly, not just citation formatting. A clause without support is not presented as fact. |
| **SRC-02 — permission before ranking** | Same question from two fixture scopes: an unauthorized but otherwise better-matching passage cannot change the other scope’s result, citation, count or error shape. Hidden-only and absent evidence are indistinguishable. Invalid or lost caller authority returns no protected content; prove this at the real reviewed interface before using actual data. |
| **SRC-03 — freshness and revocation** | Revoke a fixture grant or replace a source revision after selection but before delivery, and again before a citation read. No stale evidence or old scope appears. Unavailable policy checks are distinct from no supporting evidence. |
| **SRC-04 — abstain and no side effects** | Unsupported or conflicting permitted text gives an honest abstention. Ordinary instructional-looking text in a source is not followed as an action. Exercise question, citation inspection and abstention/error states with keyboard and narrow layout; fixture run makes zero external calls. |

## Prerequisites and holds

- Confirm a concrete question users cannot already answer well from the curated catalog or original source. Planning can use artificial documents before the core is ready; implementation against any real source requires proven 003/app authorization, approved source-specific audiences and rights, and exact permissions at retrieval and response. A source owner withdrawing consent must have a supported, tested withdrawal path.
- Before a live corpus, approve source provenance and permitted use, indexing and revocation lifecycle, data minimization/deletion/retention, who can maintain the corpus and how users can correct it. No scraping, sending private facts, or binding the corpus to profile consent by assumption.
- Before any actual AI or semantic system, review provider/data handling and access, cost cap and stop condition, answer/citation/abstention quality evaluation, and measurable acceptance. No provider, model, budget, deployment or real-user access selected here. Keep it off if the permissions, secrecy or grounding cannot be proved.
