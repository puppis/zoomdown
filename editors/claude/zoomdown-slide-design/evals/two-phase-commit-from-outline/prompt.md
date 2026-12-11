---
tags: [zoomdown-slide-design]
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

turn this outline into a zoomdown deck please, it's for my distributed systems class (about 20 min):

Two-phase commit
- roles: one coordinator, n participants (each has a local transaction)
- phase 1 (voting): coordinator sends PREPARE, each participant votes YES (and logs it) or NO
- phase 2 (decision): all YES -> COMMIT, otherwise ABORT; participants ack
- message flow for a run with 3 participants
- failures: a participant crashes before voting (coordinator times out -> abort); coordinator crashes after participants voted YES (they are blocked: cannot decide alone)
- 3PC vs 2PC: 3PC adds a pre-commit phase, non-blocking if no network partitions and bounded delays, but more messages and rounds
- assumptions: reliable channels, crash-recovery with a stable log
