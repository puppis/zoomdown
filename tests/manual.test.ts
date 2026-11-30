import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ANCHORS, ANIMATE_PROPS, BARE_FLAGS, CHART_ATTRS, EFFECT_NAMES, ELEMENT_ATTRS, ENTER_STYLES, EXIT_STYLES, FILL_STYLE_NAMES, GROUP_ATTRS,
  LABEL_SIDES, POSITION_REFERENCES, RATE_NAMES, SHAPES, SKETCH_ATTRS, TABLE_ATTRS, TABLE_RULE_NAMES, TREMBLE_ATTRS, CHART_TYPE_NAMES, ICON_KINDS, shownName, LAYOUT_ATTRS,
} from '../src/markup/ast';
import { LayoutConfig } from '../src/markup/renderer';
import { PresenterConfig } from '../src/runtime';
import { settingName } from '../src/markup/frontmatter.mjs';

const manual = readFileSync(join(__dirname, '..', 'docs', 'site', 'manual-markup.md'), 'utf8');
/** Every name written in backticks anywhere in the manual. */
const names = new Set([...manual.matchAll(/`([^`\n]+)`/g)].map((match) => match[1]));

/** Attributes are documented with hyphens (`font-size`, `only-this`), whichever way a deck writes them. */
const documented = (name: string): string => shownName(name);

function expectAll(set: Iterable<string>, what: string, show: (name: string) => string = documented): void {
  const missing = [...set].map(show).filter((name) => !names.has(name));
  expect(missing, `${what} missing from the manual`).toEqual([]);
}

describe('the markup manual', () => {
  it('names every attribute the parser accepts', () => {
    expectAll(ELEMENT_ATTRS, 'element attributes');
    expectAll(GROUP_ATTRS, 'group attributes');
    expectAll(CHART_ATTRS, 'chart attributes');
    expectAll(TABLE_ATTRS, 'table attributes');
    expectAll(SKETCH_ATTRS, 'sketch attributes');
    expectAll(TREMBLE_ATTRS, 'tremble attributes');
    expectAll(ANIMATE_PROPS, 'animate properties');
    expectAll(POSITION_REFERENCES, 'position references');
    expectAll(BARE_FLAGS, 'bare flags');
    expectAll(Object.values(LAYOUT_ATTRS).flatMap((set) => [...set]), 'layout attributes');
    expectAll(['span'], 'what a grid holds');
    expectAll(['size', 'label', 'label_side', 'side', 'smoothness', 'corner_radius', 'radius', 'points', 'start_angle', 'angle', 'play', 'muted', 'lang', 'url', 'title', 'poster', 'path', 'rotate', 'to', 'from', 'name', 'scale', 'rate', 'target', 'only-this', 'transition', 'title', 'label_width', 'line_height', 'fill_gradient', 'gradient_direction', 'underline', 'flow_top', 'flow_left'], 'other attributes');
  });

  it('names every value the parser recognizes', () => {
    expectAll(SHAPES, 'shapes', (name) => name);
    expectAll(ANCHORS, 'anchors', (name) => name);
    expectAll(['origin'], 'the group anchor', (name) => name);
    expectAll(EFFECT_NAMES, 'effects', (name) => name);
    expectAll(ENTER_STYLES, 'enter styles', (name) => name);
    expectAll(EXIT_STYLES, 'exit styles', (name) => name);
    expectAll(RATE_NAMES, 'rates', (name) => name.replace(/_/g, '-'));
    expectAll(FILL_STYLE_NAMES, 'fill styles', (name) => name);
    expectAll(TABLE_RULE_NAMES, 'table rules', (name) => name);
    expectAll(CHART_TYPE_NAMES, 'chart types', (name) => name);
    expectAll(LABEL_SIDES, 'label sides', (name) => name);
    expectAll(ICON_KINDS, 'icon names', (name) => name);
    expectAll(['zoom', 'cut', 'once', 'loop', 'left', 'center', 'right'], 'other values', (name) => name);
  });

  it('names every directive and container', () => {
    for (const kind of ['include', 'import', 'pdf', 'arrow', 'line', 'icon', 'artwork', 'brace', 'box', 'blob', 'iframe', 'show', 'hide', 'animate', 'effect', 'transform', 'move-along', 'next', 'skip-next', 'snippet']) {
      expect(manual, `[[${kind}]]`).toMatch(new RegExp(`\\[\\[${kind}[:\\]]`));
    }
    for (const container of ['::: slide', '::: styles', '::: snippet', '::: notes', '::: element', '::: group', '::: grid', '::: stack', '::: columns', '::: column', '::: multicol']) expect(manual).toContain(container);
  });

  it('names every layout and presenter key', () => {
    const layoutKeys = Object.keys(new LayoutConfig({})).filter((key) => !key.startsWith('_') && key !== 'codeFontFamily' && key !== 'fontFamily');
    expectAll(layoutKeys, 'layout keys', settingName);
    const presenterKeys = Object.keys(new PresenterConfig({})).filter((key) => key !== 'transitions');
    expectAll(presenterKeys, 'presenter keys', settingName);
  });

  it('is organized for the index: one ### entry per construct', () => {
    const entries = [...manual.matchAll(/^### (.+)$/gm)].map((match) => match[1]);
    expect(entries.length).toBeGreaterThan(50);
    expect(new Set(entries).size).toBe(entries.length);
  });
});
