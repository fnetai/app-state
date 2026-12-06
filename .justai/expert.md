---
tags:
  - app-state
  - flownet
  - index
  - state
  - ux

summary: |
  The index for `@fnet/app-state` (repo `fnetai/app-state`): the Flownet node that keeps the
  state of an application in one store, read and written by paths, with no dependency and no
  framework. It names the reference document and the tests.

queries:
  # Questions
  - "What is the fnetai/app-state repo?"
  - "Where is the documentation of @fnet/app-state?"
  - "Which version of @fnet/app-state do these documents describe?"

  # Noun/keyword phrases
  - "Index of @fnet/app-state documents"
  - "fnetai/app-state documents"

  # Imperative/task forms
  - "Find the document for the state of an application"
---

# `@fnet/app-state`

The Flownet node that keeps the state of an application: one store, read and written by
paths such as `cart.items`, that tells whoever listens what changed. It has no dependency and
knows no framework, so a flow, a server and a component can share it. `@fnet/react-app-state`
is its binding for React.

The documents describe `@fnet/app-state` 0.1.1, run on Node.js 24.12 with the Flownet CLI
1.28.0.

## Documents

| Document | Holds |
| --- | --- |
| `expert/reference/app-state.md` | the reference: what the node is for, paths and finders, the writes and what each leaves untouched, reading, `subscribe`, `watch`, `batch`, a store of its own, binding a framework, the measured speed, limits, symptoms |

## Sources

| Folder | Holds |
| --- | --- |
| `src/` | the node: `path.js` (paths), `write.js` (update, add, remove), `store.js` (the store), `index.js` (the shared store) |
| `tests/` | `store.test.mjs`, one test for each statement of the reference, and `bench.mjs` |
