import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BEGIN, END, INSTRUCTION_FILE, SKILL_DIR, SKILL_NAME, appSteps, assistants, joinNames, keepAppZip, linkSkill, packSkill, removeInstruction, setupAssistants, skillFingerprint, unlinkSkill, withInstruction, withoutInstruction, writeInstruction } from '../editing/skills/install.mjs';
import { COPY_MARK, colorEnabled, doneText, paint, setupCopy, todoText } from '../editing/files.mjs';
import { readDirectory, readEntry } from '../bin/bundle.mjs';

/** A path or a line with paths, with the separators of macOS and Linux (for a Windows host). */
const slash = (text: string) => text.replaceAll('\\', '/');

const instruction = readFileSync(INSTRUCTION_FILE, 'utf8');
let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'zoomdown-skill-'));
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

describe('the standing instruction', () => {
  it('is added once, between its markers, after what the file already says', () => {
    const once = withInstruction('# Mine\n\nBe brief.\n', instruction);
    expect(once).toBe(`# Mine\n\nBe brief.\n\n${BEGIN}\n${instruction.trim()}\n${END}\n`);
    expect(withInstruction(once, instruction)).toBe(once);
    expect(withInstruction('', instruction)).toBe(`${BEGIN}\n${instruction.trim()}\n${END}\n`);
  });

  it('is replaced where its markers are, and the rest of the file stays', () => {
    const old = `# Mine\n\n${BEGIN}\nan older wording\n${END}\n\n# More of mine\n`;
    expect(withInstruction(old, 'the new wording')).toBe(`# Mine\n\n${BEGIN}\nthe new wording\n${END}\n\n# More of mine\n`);
  });

  it('comes out leaving the file as it was', () => {
    const mine = '# Mine\n\nBe brief.\n';
    expect(withoutInstruction(withInstruction(mine, instruction))).toBe(mine);
    expect(withoutInstruction(withInstruction('', instruction))).toBe('');
    expect(withoutInstruction(`# A\n\n${BEGIN}\nx\n${END}\n\n# B\n`)).toBe('# A\n\n# B\n');
  });

  it('is written into a file that does not exist yet, and taken out again', () => {
    const file = join(home, '.claude', 'CLAUDE.md');
    expect(writeInstruction(file, instruction)).toBe('added');
    expect(writeInstruction(file, instruction)).toBe('kept');
    expect(writeInstruction(file, 'a new wording')).toBe('updated');
    expect(removeInstruction(file)).toBe('removed');
    expect(removeInstruction(file)).toBe('absent');
    expect(readFileSync(file, 'utf8')).toBe('');
  });

  it('names the skill and the .zd files, as the docs quote it', () => {
    expect(instruction).toMatch(/zoomdown-slide-design/);
    expect(instruction).toMatch(/\.zd/);
    const page = readFileSync(resolve(__dirname, '..', 'docs', 'site', 'ai-assistants.md'), 'utf8').replace(/\s+/g, ' ');
    expect(page.includes(instruction.trim()), 'docs/site/ai-assistants.md quotes editing/skills/instruction.md word for word').toBe(true);
  });
});

describe('where each assistant looks', () => {
  it('Claude Code in ~/.claude, Codex in ~/.agents/skills and ~/.codex', () => {
    const [claude, codex] = assistants({ env: {}, home });
    expect(claude).toMatchObject({ key: 'claude', installed: false, skills: join(home, '.claude', 'skills'), instructions: join(home, '.claude', 'CLAUDE.md') });
    expect(codex).toMatchObject({ key: 'codex', installed: false, skills: join(home, '.agents', 'skills'), instructions: join(home, '.codex', 'AGENTS.md') });
    mkdirSync(join(home, '.codex'));
    expect(assistants({ env: {}, home })[1].installed).toBe(true);
  });

  it('follows CLAUDE_CONFIG_DIR and CODEX_HOME, and an AGENTS.override.md that Codex reads instead', () => {
    const codexHome = join(home, 'codex-home');
    mkdirSync(codexHome);
    writeFileSync(join(codexHome, 'AGENTS.override.md'), '');
    const [claude, codex] = assistants({ env: { CLAUDE_CONFIG_DIR: join(home, 'claude-config'), CODEX_HOME: codexHome }, home });
    expect(claude.skills).toBe(join(home, 'claude-config', 'skills'));
    expect(codex.instructions).toBe(join(codexHome, 'AGENTS.md'));
    writeFileSync(join(codexHome, 'AGENTS.override.md'), 'Use tabs.\n');
    expect(assistants({ env: { CODEX_HOME: codexHome }, home })[1].instructions).toBe(join(codexHome, 'AGENTS.override.md'));
  });
});

describe('the skill folder', () => {
  it('is linked to this copy of ZoomDown, once', () => {
    const skills = join(home, '.claude', 'skills');
    expect(linkSkill(skills).action).toBe('linked');
    const target = join(skills, 'zoomdown-slide-design');
    expect(lstatSync(target).isSymbolicLink()).toBe(true);
    expect(realpathSync(target)).toBe(realpathSync(SKILL_DIR));
    expect(linkSkill(skills).action).toBe('kept');
    expect(unlinkSkill(skills).action).toBe('removed');
    expect(existsSync(target)).toBe(false);
    expect(unlinkSkill(skills).action).toBe('absent');
  });

  it('replaces a link to another place, and moves an older copy out of the skills', () => {
    const skills = join(home, '.agents', 'skills');
    mkdirSync(skills, { recursive: true });
    // A junction on Windows, where symbolic links need a privilege.
    symlinkSync(join(home, 'gone'), join(skills, 'zoomdown-slide-design'), process.platform === 'win32' ? 'junction' : undefined);
    expect(linkSkill(skills)).toMatchObject({ action: 'relinked', from: join(home, 'gone') });
    unlinkSkill(skills);
    const copy = join(skills, 'zoomdown-slide-design');
    mkdirSync(copy);
    writeFileSync(join(copy, 'SKILL.md'), '---\nname: zoomdown-slide-design\ndescription: old\n---\n');
    const result = linkSkill(skills);
    expect(result).toMatchObject({ action: 'moved', from: join(home, '.agents', 'zoomdown-slide-design.previous') });
    expect(readFileSync(join(home, '.agents', 'zoomdown-slide-design.previous', 'SKILL.md'), 'utf8')).toMatch(/description: old/);
    expect(realpathSync(copy)).toBe(realpathSync(SKILL_DIR));
  });

  it('where no link can be made, copies the skill, and replaces that copy on each run', () => {
    // A skill of its own, so that the test can change it.
    const source = join(home, 'ZoomDown', 'zoomdown-slide-design');
    mkdirSync(join(source, 'references'), { recursive: true });
    writeFileSync(join(source, 'SKILL.md'), '---\nname: zoomdown-slide-design\ndescription: first\n---\n');
    writeFileSync(join(source, 'references', 'markup.md'), 'first notes');
    const skills = join(home, '.claude', 'skills');
    const copy = join(skills, 'zoomdown-slide-design');
    const noLink = { link: () => { throw new Error('no links on this disk'); } };
    expect(linkSkill(skills, source, noLink).action).toBe('copied');
    expect(setupCopy(copy)).toBe(true);
    expect(existsSync(join(copy, COPY_MARK))).toBe(true);
    // The skill changes (a file changed, one gone): the next run brings the copy up to date.
    writeFileSync(join(source, 'SKILL.md'), '---\nname: zoomdown-slide-design\ndescription: second\n---\n');
    rmSync(join(source, 'references', 'markup.md'));
    expect(linkSkill(skills, source, noLink).action).toBe('refreshed');
    expect(readFileSync(join(copy, 'SKILL.md'), 'utf8')).toMatch(/description: second/);
    expect(existsSync(join(copy, 'references', 'markup.md'))).toBe(false);
    expect(existsSync(join(home, '.claude', 'zoomdown-slide-design.previous'))).toBe(false);
    // Where links can be made after all, the link takes the copy's place; --remove takes a copy away.
    expect(linkSkill(skills, source).action).toBe('linked');
    expect(lstatSync(copy).isSymbolicLink()).toBe(true);
    unlinkSkill(skills, source);
    linkSkill(skills, source, noLink);
    expect(unlinkSkill(skills, source).action).toBe('removed');
    expect(existsSync(copy)).toBe(false);
  });

  it('leaves alone a folder of the same name that is not the skill', () => {
    const skills = join(home, 'skills');
    mkdirSync(join(skills, 'zoomdown-slide-design'), { recursive: true });
    writeFileSync(join(skills, 'zoomdown-slide-design', 'notes.txt'), 'mine');
    expect(() => linkSkill(skills)).toThrow(/is not ZoomDown's/);
    expect(unlinkSkill(skills).action).toBe('left');
    expect(readFileSync(join(skills, 'zoomdown-slide-design', 'notes.txt'), 'utf8')).toBe('mine');
  });

  it('packs into a zip with the folder at the top, for the apps', async () => {
    const zip = join(home, 'skill.zip');
    const info = await packSkill(zip);
    const listing = await readDirectory(zip);
    const names = listing!.entries.map((entry) => entry.name);
    expect(info.files).toBe(names.length);
    expect(names.every((name) => name.startsWith('zoomdown-slide-design/'))).toBe(true);
    expect(names).toContain('zoomdown-slide-design/SKILL.md');
    expect(names).toContain('zoomdown-slide-design/agents/openai.yaml');
    expect(names.some((name) => /\/\./.test(name))).toBe(false);
    const skill = listing!.entries.find((entry) => entry.name === 'zoomdown-slide-design/SKILL.md')!;
    expect((await readEntry(zip, skill)).toString('utf8')).toBe(readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8'));
  });
});

describe('the zip kept for the apps', () => {
  it('is made again only when the skill changed, and says so', async () => {
    const source = join(home, 'skill');
    mkdirSync(source);
    writeFileSync(join(source, 'SKILL.md'), '---\nname: zoomdown-slide-design\ndescription: first\n---\n');
    const zip = join(home, 'kept', 'zoomdown-slide-design.zip');
    expect(await keepAppZip(zip, source)).toEqual({ zip, made: true, changed: false });
    expect(existsSync(zip)).toBe(true);
    expect(await keepAppZip(zip, source)).toEqual({ zip, made: false, changed: false });
    // A hidden file, as the mark of a copy, is not part of the skill.
    writeFileSync(join(source, '.zoomdown-copy'), 'mark');
    expect((await keepAppZip(zip, source)).made).toBe(false);
    const before = skillFingerprint(source);
    writeFileSync(join(source, 'notes.md'), 'more');
    expect(skillFingerprint(source)).not.toBe(before);
    expect(await keepAppZip(zip, source)).toEqual({ zip, made: true, changed: true });
    const listing = await readDirectory(zip);
    expect(listing!.entries.map((entry) => entry.name)).toContain('zoomdown-slide-design/notes.md');
    expect(await keepAppZip(zip, source)).toEqual({ zip, made: false, changed: false });
    // A zip taken away is made again, with nothing to upload anew.
    rmSync(zip);
    expect(await keepAppZip(zip, source)).toEqual({ zip, made: true, changed: false });
  });
});

describe('what the setup says', () => {
  const claudeApp = { name: 'the Claude app', installed: true };
  const chatgptApp = { name: 'the ChatGPT app', installed: true };
  const say = async (options: Parameters<typeof setupAssistants>[0]) => {
    const lines: string[] = [];
    // The tools for assistants have tests of their own (tests/assistant-tools.test.ts).
    const result = await setupAssistants({ env: {}, home, found: [], tools: false, ...options, log: (line: string) => lines.push(line) });
    return { lines, result };
  };

  it('asks before giving an assistant found the skill, and not about one named with --only', async () => {
    mkdirSync(join(home, '.claude'));
    mkdirSync(join(home, '.codex'));
    const asked: string[] = [];
    const confirm = async (question: string): Promise<boolean> => {
      asked.push(question);
      return question === 'Set up Codex?';
    };
    const { lines, result } = await say({ confirm });
    expect(asked).toEqual(['Set up Claude Code?', 'Set up Codex?']);
    expect(lines.map(slash)).toContain(slash(`  Links ~/.claude/skills/${SKILL_NAME} to ${SKILL_DIR}.`));
    expect(lines.map(slash)).toContain('  Adds one line to ~/.claude/CLAUDE.md, between marker lines, telling it to use the skill for .zd files.');
    expect(lines).toContain('  left as it is');
    expect(result.setUp).toEqual(['Codex']);
    expect(existsSync(join(home, '.claude', 'skills', SKILL_NAME))).toBe(false);
    expect(existsSync(join(home, '.claude', 'CLAUDE.md'))).toBe(false);
    // Codex has the skill now: only Claude Code is asked about again, and not when named.
    asked.length = 0;
    await say({ confirm });
    expect(asked).toEqual(['Set up Claude Code?']);
    asked.length = 0;
    expect((await say({ confirm, only: ['claude'] })).result.setUp).toEqual(['Claude Code']);
    expect(asked).toEqual([]);
  });

  it('names the assistants it set up, and only those', async () => {
    mkdirSync(join(home, '.claude'));
    mkdirSync(join(home, '.codex'));
    const both = await say({});
    expect(both.result.setUp).toEqual(['Claude Code', 'Codex']);
    expect(both.lines).toContain("Claude Code and Codex now have the skill. Start a new Claude Code or Codex session to use it: sessions already open don't see it.");
    expect(both.lines.join('\n')).not.toMatch(/Start a new session of the assistant/);
    const one = await say({ only: ['claude'] });
    expect(one.lines).toContain("Claude Code now has the skill. Start a new Claude Code session to use it: sessions already open don't see it.");
    expect((await say({ list: true })).lines.join('\n')).not.toMatch(/now ha(s|ve) the skill/);
    expect((await say({ remove: true })).lines.join('\n')).not.toMatch(/now ha(s|ve) the skill/);
  });

  it('says nothing about sessions when no assistant is found', async () => {
    const { lines, result } = await say({});
    expect(result.setUp).toEqual([]);
    expect(lines).toEqual(['Claude Code: not found', 'Codex: not found']);
  });

  it('groups the apps found into one block of steps left to the user, saying why', async () => {
    const { lines, result } = await say({ found: [claudeApp, chatgptApp] });
    expect(result.apps).toEqual(['the Claude app', 'the ChatGPT app']);
    const block = lines.slice(lines.indexOf('To do by hand (optional): the Claude app and the ChatGPT app'));
    expect(block[0]).toBe('To do by hand (optional): the Claude app and the ChatGPT app');
    expect(block[1]).toMatch(/These apps store skills in your online account\. Setup can’t upload files for you\. Follow these steps in each app\./);
    expect(block.join('\n')).toMatch(/npm run setup -- --only ai --zip/);
    expect(block.join('\n')).toMatch(/editing\/skills\/instruction\.md/);
    expect(block.at(-1)).toMatch(/ai-assistants\.html#set-up-the-skill$/);
    expect(appSteps([claudeApp])[1]).toMatch(/^ {2}This app stores skills in your online account\. Setup can’t upload files for you\. Follow these steps in the app\.$/);
    // With the zip the setup keeps: its path in the first step, or, the skill changed, the update.
    const zip = join(home, 'ZoomDown', 'editing', 'skills', 'zoomdown-slide-design.zip');
    expect(slash(appSteps([claudeApp], { zip, made: true, changed: false }, home)[2])).toBe("  1. Upload this ZIP file: ~/ZoomDown/editing/skills/zoomdown-slide-design.zip");
    expect(appSteps([claudeApp, chatgptApp], { zip, made: true, changed: true }, home).map(slash)).toEqual([
      'To do by hand: update the skill in the Claude app and the ChatGPT app. The uploaded copy is out of date.',
      '  If you installed it in either app, remove the old version and upload the new ZIP file below.',
      '  ~/ZoomDown/editing/skills/zoomdown-slide-design.zip',
      '  Steps: https://puppis.github.io/zoomdown/ai-assistants.html#when-the-skill-changes',
    ]);
    const kept = join(home, 'kept.zip');
    const { lines: withZip } = await say({ found: [claudeApp], appZip: kept });
    expect(existsSync(kept)).toBe(true);
    expect(slash(withZip.join('\n'))).toMatch(/1\. Upload this ZIP file: ~\/kept\.zip/);
    expect((await say({ found: [claudeApp], appZip: kept, list: true })).lines.join('\n')).not.toMatch(/kept\.zip/);
    expect(appSteps([])).toEqual([]);
    expect((await say({ found: [claudeApp], remove: true })).lines.join('\n')).not.toMatch(/To do by hand/);
  });

  it('joins names in plain words', () => {
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B'])).toBe('A and B');
    expect(joinNames(['A', 'B', 'C'], 'or')).toBe('A, B or C');
  });

  it('writes plain text to its own log, which is not a terminal', async () => {
    mkdirSync(join(home, '.claude'));
    const { lines } = await say({ found: [claudeApp] });
    expect(lines.join('\n')).not.toMatch(/\u001b\[/);
  });
});

describe('color', () => {
  it('only for a terminal, and never with NO_COLOR', () => {
    expect(colorEnabled({ isTTY: false }, {})).toBe(false);
    expect(colorEnabled({}, {})).toBe(false);
    expect(colorEnabled({ isTTY: true }, { NO_COLOR: '1' })).toBe(false);
    expect(colorEnabled({ isTTY: true }, {})).toBe(true);
    expect(colorEnabled({ isTTY: true }, { NO_COLOR: '' })).toBe(true);
  });

  it('adds nothing when off, and ANSI codes when on', () => {
    expect(paint('done', ['green'], false)).toBe('done');
    expect(doneText('done', false)).toBe('done');
    expect(todoText('left to you', false)).toBe('left to you');
    expect(doneText('done', true)).toBe('\u001b[32mdone\u001b[39m');
    expect(todoText('left to you', true)).toBe('\u001b[1m\u001b[33mleft to you\u001b[39m\u001b[22m');
  });
});
