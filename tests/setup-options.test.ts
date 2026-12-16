import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chosenParts, parseOptions } from '../scripts/setup.mjs';

describe('npm run setup', () => {
  it('runs every part, or those --only names, asking only about what it was not told', () => {
    expect(chosenParts([])).toMatchObject({ editors: true, ai: true, app: true, editorKeys: [], assistantKeys: [], appNamed: false });
    expect(chosenParts(['app'])).toMatchObject({ editors: false, ai: false, app: true, appNamed: true });
    // A part named whole goes over everything it finds, asking; items named are not asked about.
    expect(chosenParts(['editors'])).toMatchObject({ editors: true, ai: false, app: false, editorKeys: [] });
    expect(chosenParts(['vscode', 'claude'])).toMatchObject({ editors: true, ai: true, app: false, editorKeys: ['vscode'], assistantKeys: ['claude'] });
  });

  it('takes the options of every part, and says what --only may name', () => {
    expect(parseOptions(['--only', 'editors,app', '--list'])).toMatchObject({ only: ['editors', 'app'], list: true, remove: false });
    expect(parseOptions(['--only', 'ai', '--no-tools', '--zip', '/tmp/skill.zip'])).toMatchObject({ tools: false, zip: resolve('/tmp/skill.zip') });
    expect(() => parseOptions(['--only', 'emacs,notepad'])).toThrow(/--only notepad: name a part/);
    expect(() => parseOptions(['all'])).toThrow(/unknown option all/);
  });
});
