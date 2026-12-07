# The test list: plan the what, discover the how

Writing tests first is not yet TDD. Four things get lost when an agent plans a
feature as code and another agent copies it:

1. **A plan written in code.** Ready-made assertions are guesses that look
   precise. If one is wrong, the executor copies it, the test goes red then
   green, and the error enters the suite as if it had been validated. Reviewing
   test code is almost reviewing the implementation: an invented business rule
   hides in an `expect(...)`.
2. **No method in the order of tests.** Tests that follow implementation tasks
   do not drive the design. In TDD the order of the tests is what makes the
   design emerge.
3. **The agent settles ambiguities.** "Business or calendar days? Threshold
   included or excluded?" An agent that picks and logs its choice hides a
   business decision that you discover afterwards.
4. **Nobody knows where a test comes from.** Coverage of every requirement is
   checked, but a test born from a rule nobody asked for goes unnoticed.

## Two steps, two agents (or two explicit phases)

### 1. Analysis: write the test list, not the code

The analysis agent (or you, in a separate phase) produces a plan that the human
reads before anything is built. It contains, in order:

| Field | Content |
|---|---|
| Label | business language, should-style (FLFI: one behaviour per label), e.g. `should prevent adding a trainer once the plan's trainer limit is reached` |
| Source | a quote of the need (spec, scenario, issue, Kael's words), **or** `⚠️ deduced` with the reasoning |
| Forces | what this test obliges the code to change (the next transformation) |
| Touches | where the solution will roughly go (module, use case, route), not how |
| Open questions | each ambiguity found, as a question for the human |

It writes **no assertions and no implementation**. The plan fixes what to prove
and where to go; the executor discovers how.

Review rule: read the `⚠️ deduced` lines first. That is where hallucinated rules
show up. A deduced test only stays in the list if the human confirms it.

### 2. Execution: unroll the list, Red -> Green

The executor takes the labels in order, one Red -> Super Green -> Refining
Refactoring cycle each (see `SKILL.md`). It is free on the code: it writes the
assertion against the real code, may try something that fails and back out,
and finds the right shape. It is bound by the list:

- It does not add a test of its own. If it discovers a missing test, it
  **proposes** it (label, source, why) and waits; it does not write it alone.
- It does not reorder silently; a better order is proposed like a missing test.
- Each test in the code keeps its source, as a comment or in the PR table:
  `// source: docs/specs/plans.md S3 "a plan has a trainer limit"` or
  `// source: ⚠️ deduced, confirmed by Kael 2026-12-07`.

## Order the tests with the Transformation Priority Premise

Each next test must contradict the current code and force the next, smallest
transformation. Prefer, from simplest to most complex:

1. nothing -> a constant (the degenerate case: empty, zero, none)
2. constant -> variable or argument
3. one unconditional statement -> a conditional (`if`)
4. a scalar -> a collection
5. a conditional -> a loop or iteration
6. a statement -> a recursion / a call to a new collaborator
7. a value -> a mutated state, a new aggregate rule, a side effect at a port

Order the list so that each label climbs at most one step: degenerate case,
one simple example, the rule that introduces the condition, the boundary
(included/excluded threshold), the collection, the failure cases. If a test
would make the code jump several steps at once, split it or put a simpler one
before it. The result: every line of code was asked for by a test.

## Ambiguity: ask and stop

The agent has no right to guess a business rule. When the spec does not decide
(days, rounding, inclusive bounds, currency, time zone, who may do what, what
happens on error), it:

1. writes the question with the reasonable options,
2. stops the cycle that depends on it (other independent labels may continue),
3. resumes only with the human's answer, which becomes the test's source.

Technical choices that do not change observable behaviour (naming, structure)
are the executor's to make; they are not business rules.

## Template

```markdown
## Test list — <feature> (<issue / spec>)

Direction: <2–4 lines: the use case, the boundary, the modules touched>

| # | Label (should …) | Source | Forces | Touches |
|---|---|---|---|---|
| 1 | should return no trainers for a new plan | spec S1 "a new plan is empty" | constant | Plan aggregate |
| 2 | should add a trainer to a plan | spec S1 "the owner adds trainers" | collection | AddTrainer use case |
| 3 | should prevent adding a trainer once the trainer limit is reached | spec S2 "limit per plan" | conditional | Plan aggregate |
| 4 | should allow adding when exactly one place is left | ⚠️ deduced: boundary of S2 | boundary | Plan aggregate |

Open questions:
- Is the limit counted on active trainers only, or on invited ones too?
```
