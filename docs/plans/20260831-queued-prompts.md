# Durable Queued Prompts

## Status

Implementation in progress on the isolated `ticket-1-queued-prompts` Desktop
worktree. The required Happy Agent API change is staged in its sibling local
worktree. Neither repository is published or pushed.

## End result

Submitting while an agent is working adds the prompt to an ordered, durable
queue instead of steering the active run. Every pending prompt remains visible
below the live status, survives reconnect and daemon restart, and offers Edit
and Cancel until the daemon accepts it.

- Queue depth is the daemon's existing bounded durable pending-message depth,
  not one Desktop-only slot.
- The daemon remains authoritative for queue order and acceptance.
- An idle submission still starts immediately through the same queue path.
- Cancel withdraws the whole pending message.
- Edit first withdraws successfully, then restores its text and inline images
  to the current composer. A failed acceptance race leaves the composer alone.
- Once acceptance wins, the message is ordinary history and cannot be edited or
  canceled by this feature.

## Cross-repository contract

Happy Agent adds:

```text
POST /v0/agents/:agentId/messages/:messageId/withdraw
{ mutationId?: string }
```

The first success atomically removes the durable pending message, reserves its
identity as withdrawn, emits one `message.withdrawn` event, and returns 200.
Repeats return 200 without another event. Unknown IDs return 404; already
accepted IDs return 409. Acceptance and withdrawal claim one durable decision,
so exactly one side wins even when they race.

The local-only test setup links Desktop to the staged client build. Published
package versions and release manifests remain unchanged until a separate
release decision.

## Desktop ownership

- `happyAgentConnection` submits ordinary messages with `delivery: "queue"`,
  applies `message.withdrawn` through the shared client replica, and exposes an
  awaitable withdrawal mutation.
- `happyAgentChatStore` projects every pending user message and owns the
  cancel/edit request lifecycle and user-facing mutation error.
- `happyAgentWorkspaceStore` restores an edited message into the existing
  composer only after withdrawal succeeds.
- `ConversationView` renders the trailing pending queue with shared message
  components and small Edit/Cancel controls.
- `AppHappyAgentView` remains glue: it passes callbacks only when the current
  conversation is writable and the selected Happy Agent is reachable.

No queue state lives in React, Electron, or a Desktop persistence layer.

## Reconnect and concurrency behavior

- Bootstrap supplies the complete pending queue after first connection,
  reconnect, or daemon restart.
- The event cursor closes the bootstrap race. `message.created`, run acceptance,
  and `message.withdrawn` all reconcile through the same replica.
- Multiple Desktop or remote clients may act on the same queue. A withdrawal
  observed elsewhere removes the row here; a losing local Edit reports the 409
  and does not overwrite the current draft.
- The message ID remains a tombstone after withdrawal, preventing a timed-out
  send retry from recreating canceled work.

## Local verification

Run a locally built daemon with `HAPPY_HOME_DIR` under the shared `.context`
folder, and point Desktop at that daemon's explicit socket and token paths.
This keeps the installed `~/.happy` daemon, database, and downloaded release
untouched.

Verification covers:

- Base withdrawal, idempotence, tombstone, restart, and acceptance race;
- API response codes, one event with mutation echo, pending bootstrap removal,
  and retry rejection;
- Desktop projection of queue delivery and withdrawal events;
- Edit-after-success and cancel behavior;
- manual Desktop use with several queued prompts while a run is active.

Do not run Agent Base chaos suites as part of this local feature pass.
