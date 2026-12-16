# Skills for AI assistants

Run `npm run setup -- --only ai` in the ZoomDown folder. For options, use `npm run setup -- --help`.

| File | Purpose |
| --- | --- |
| `zoomdown-slide-design/` | Teaches an assistant to write and revise ZoomDown decks. See the README in that folder for details. |
| `install.mjs` | Sets up Claude Code and Codex. |
| `instruction.md` | Tells the assistant to use the skill for every `.zd` file. The installer adds it to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`. For the Claude and ChatGPT apps, paste it into the app settings. |
| `zoomdown-slide-design.zip` | Upload this archive to Claude or ChatGPT. Setup creates it when it detects either app and rebuilds it when the skill changes. Git ignores the archive and the hidden file that tracks its source version. |

[Write decks with an AI assistant](https://puppis.github.io/zoomdown/ai-assistants.html#set-up-the-skill)
explains the setup step by step, for each assistant.
