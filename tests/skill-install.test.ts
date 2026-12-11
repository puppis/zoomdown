import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BEGIN, END, INSTRUCTION_FILE, SKILL_DIR, assistants, linkSkill, packSkill, removeInstruction, unlinkSkill, withInstruction, withoutInstruction, writeInstruction } from '../editing/skills/install.mjs';
import { readDirectory, readEntry } from '../bin/bundle.mjs';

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
