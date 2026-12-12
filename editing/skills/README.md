# Skills for AI assistants

| File | What it is |
| --- | --- |
| `zoomdown-slide-design/` | the design skill, which teaches an assistant to write and revise ZoomDown decks; its README says more |
| `install.mjs` | sets the skill up for Claude Code and Codex; run it as `npm run setup:ai` from the folder `ZoomDown` (`npm run setup:ai -- --help` lists the options) |
| `instruction.md` | the standing instruction that has the assistant use the skill for every `.zd` file; the installer adds it to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`, and you paste it into the settings of the Claude and ChatGPT apps |
| `zoomdown-slide-design.zip` | made by the setup when it finds the Claude or ChatGPT app, and made again when the skill changes: the zip to upload there (git ignores it, and the hidden file beside it that records the skill it was made from) |

[Write decks with an AI assistant](https://puppis.github.io/zoomdown/ai-assistants.html#set-up-the-skill)
explains the setup step by step, for each assistant.
