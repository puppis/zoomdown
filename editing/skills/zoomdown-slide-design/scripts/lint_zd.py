#!/usr/bin/env python3
"""Lint a ZoomDown deck's source for design problems the parser does not catch.

usage: python3 lint_zd.py deck.zd [more.zd ...]

It reads the markup only (imports are not followed) and reports, per slide:
  COORD   a coordinate (x=, y=, at=(…)) on text, outside a drawing's own frame
  SIZE    font-size= on a block (sizes belong to the theme's styles)
  HEX     a hex color inside a slide (colors are named in the front matter)
  TITLE   a .title longer than about 28 characters (it wraps at 80 points)
  WORDS   a slide with a lot of prose (per view, on a slide whose viewport moves)
  LIST    a list with more than four items (four per column in a ::: multicol; a column's list on its own)
  TILE    a child slide without a title, or a tile linked by an arrow
  TREE    a tree deeper than three levels below its root, or a parent with many children
  CHAIN   a page that continues another (at=top-left:#page.left or .top) whose flow starts at
          its edge, where the page before shows, or whose caption makes the camera zoom out
  EDIT    only-this, start-here or debug, left from editing a few slides: remove them before
          handing the deck over
Warnings are hints: a deliberate exception may stay, but say why in a comment.
"""
import re
import sys
from collections import defaultdict

TITLE_MAX = 28
WORDS_MAX = 70
LIST_MAX = 4
CHILDREN_MAX = 6
DEPTH_MAX = 3

OPEN = re.compile(r'^(:{3,})\s*([A-Za-z][\w-]*)?\s*(\{.*\})?\s*$')
CLOSE = re.compile(r'^(:{3,})\s*$')
ATTRS = re.compile(r'\{([^{}]*)\}\s*$')
INCLUDE = re.compile(r'\[\[include:\s*#([\w.-]+)')
CHAIN = re.compile(r'\[\[include:\s*#([\w.-]+)[^\]]*?\bat=top-left:#([\w.-]+)\.(left|top)(?![\w-])')
ARROW = re.compile(r'\[\[(?:arrow|line):\s*#([\w.-]+)\s*(?:->|--)\s*#([\w.-]+)')
HEADING = re.compile(r'^(#{1,6})\s+(.*?)\s*(\{[^{}]*\})?\s*$')
SLIDE_ID = re.compile(r'#([A-Za-z_][\w.-]*)')
COORD = re.compile(r'(?<![\w-])(?:x|y)=-?[\d.]+|at=(?:[a-z-]+:)?\(')
# The flags that serve while editing a few slides, set on a slide or an include (debug=false is not one).
EDITING = re.compile(r'(?<![\w-])(only-this|start-here|debug)(?![\w-])(?!=false)')
HEXCOLOR = re.compile(r'(?:color|fill-color|border-color|col-rule-color|row-rule-color|header-color|label-color)=#[0-9A-Fa-f]{3,8}\b')
DRAWINGS = {'graph', 'timeline', 'group'}
# The drawings whose text is labels, not prose: a group's text is prose like any other.
LABELLED = {'graph', 'timeline'}


def strip_markup(text):
    # A picture's description is for those who cannot see it: it is not on the slide.
    text = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', text)
    text = re.sub(r'\$[^$]*\$', ' x ', text)
    text = re.sub(r'\{[^{}]*\}', ' ', text)
    text = re.sub(r'\[\[.*?\]\]', ' ', text)
    text = re.sub(r'[*_`~^\[\]()#>|\\]', ' ', text)
    return text


def lint(path):
    lines = open(path, encoding='utf-8').read().split('\n')
    problems = []
    # Skip the front matter.
    start = 0
    if lines and lines[0].strip() == '---':
        for i in range(1, len(lines)):
            if lines[i].strip() in ('---', '...'):
                start = i + 1
                break
    stack = []          # open containers: (colons, kind, attributes)
    slide = None        # current slide id
    slides = {}         # id -> {'line', 'title', 'includes', 'words', 'caption'}
    in_fence = False
    in_comment = False
    list_run = 0
    list_start = 0

    def list_limit():
        # A list poured over the columns of a multicol may be as long as they hold.
        for _, kind, attrs in reversed(stack):
            if kind == 'multicol':
                cols = re.search(r'(?<![\w-])columns=(\d+)', attrs)
                return LIST_MAX * (int(cols.group(1)) if cols else 2)
        return LIST_MAX

    def end_list():
        # A list ends at a line that is not one of its items, and at a container's edge: two
        # lists in two columns are two lists.
        nonlocal list_run
        limit = list_limit()
        if list_run > limit:
            advice = 'split it, or give the multicol more columns' if limit > LIST_MAX else 'split it, or use a grid or a multicol'
            problems.append((list_start, 'LIST', f'{list_run} items in one list: {advice}'))
        list_run = 0

    for n in range(start, len(lines)):
        raw = lines[n]
        line = raw.strip()
        ln = n + 1
        if in_comment:
            if '-->' in line:
                in_comment = False
            continue
        if line.startswith('<!--'):
            if '-->' not in line:
                in_comment = True
            continue
        if re.match(r'^(```|~~~)', line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        m = OPEN.match(line)
        if m and m.group(2):
            end_list()
            kind = m.group(2)
            stack.append((len(m.group(1)), kind, m.group(3) or ''))
            if kind == 'slide':
                sid = SLIDE_ID.search(m.group(3) or '')
                slide = sid.group(1) if sid else f'line{ln}'
                slides[slide] = {'line': ln, 'title': None, 'includes': [], 'words': 0, 'caption': False, 'attrs': m.group(3) or ''}
            attrs = m.group(3) or ''
            if kind == 'slide':
                for flag in sorted(set(EDITING.findall(attrs))):
                    problems.append((ln, 'EDIT', f'{flag} on #{slide}, left from editing: remove it before handing the deck over'))
            if kind != 'slide' and 'font-size=' in attrs:
                problems.append((ln, 'SIZE', f'font-size on a ::: {kind}: use the theme\'s sizes'))
            continue
        if CLOSE.match(line):
            end_list()
            if stack:
                closed = stack.pop()
                if closed[1] == 'slide':
                    slide = None
            continue
        if slide is None:
            continue
        kinds = [k for _, k, _ in stack]
        if 'notes' in kinds:
            continue  # presenter notes are not on the slide
        in_drawing = any(k in DRAWINGS for k in kinds)
        in_labels = any(k in LABELLED for k in kinds)
        info = slides[slide]
        # Lists: count consecutive items at the top level of indentation.
        if re.match(r'^([-*+]|\d+\.)\s', raw):
            if list_run == 0:
                list_start = ln
            list_run += 1
        elif line == '' or raw.startswith(' '):
            pass
        else:
            end_list()
        if line == '' and list_run and n + 1 < len(lines) and not re.match(r'^\s*([-*+]|\d+\.)\s', lines[n + 1]):
            end_list()
        for inc in INCLUDE.findall(line):
            info['includes'].append((inc, ln))
        for directive in re.findall(r'\[\[include:[^\]]*\]\]', line):
            for flag in sorted(set(EDITING.findall(directive.split('#', 1)[-1]))):
                problems.append((ln, 'EDIT', f'{flag} on an include, left from editing: remove it before handing the deck over'))
        cm = CHAIN.search(line)
        if cm:
            # A page that continues the one before it: a column (.left) or a row (.top) of pages.
            info.setdefault('chain', {})[cm.group(1)] = (cm.group(2), cm.group(3), ln, re.search(r'(?<![\w-])preview(?![\w-])', line) is not None)
        am = ARROW.search(line)
        if am:
            info.setdefault('arrows', []).append((am.group(1), am.group(2), ln))
        if line.startswith('[[move-viewport:'):
            info['views'] = info.get('views', 1) + 1
        if HEXCOLOR.search(line):
            problems.append((ln, 'HEX', 'a hex color inside a slide: name it under colors: in the front matter'))
        is_directive = line.startswith('[[')
        attrs_m = ATTRS.search(line)
        attrs = attrs_m.group(1) if attrs_m else ''
        h = HEADING.match(line)
        if h:
            text = re.sub(r'\$[^$]*\$', 'xx', h.group(2)).strip()
            hattrs = h.group(3) or ''
            if info['title'] is None:
                info['title'] = (text, ln)
                if 'step=-1' in hattrs:
                    info['caption'] = True
            if len(text) > TITLE_MAX and '.title' in hattrs:
                problems.append((ln, 'TITLE', f'"{text}" is {len(text)} characters: at the title size it wraps; shorten it and move the claim to a first line'))
            attrs = hattrs[1:-1] if hattrs else ''
        if attrs and not is_directive and not in_drawing:
            if COORD.search(attrs) and not line.startswith('$$') and not line.startswith('!['):
                problems.append((ln, 'COORD', 'a text placed by coordinates: place it in the flow, a layout or against another element'))
            if 'font-size=' in attrs:
                problems.append((ln, 'SIZE', 'font-size on a block: use the theme\'s sizes and change the layout to make room'))
        if not is_directive and line and not h and not line.startswith('|') and not in_labels:
            info['words'] += len(strip_markup(line).split())
    end_list()

    # Tree checks.
    children = {s: [c for c, _ in v['includes']] for s, v in slides.items()}
    included = {c for cs in children.values() for c in cs}
    continuing = {c for v in slides.values() for c in v.get('chain', {})}
    for s, v in slides.items():
        # A slide whose viewport moves shows its prose a view at a time.
        views = v.get('views', 1)
        if v['words'] > WORDS_MAX * views:
            per = f' over {views} views' if views > 1 else ''
            problems.append((v['line'], 'WORDS', f'#{s} has about {v["words"]} words of prose{per}: show it (diagram, table, formula) or split it'))
        # A chain of pages is one node of the plan: its continuations do not count as children.
        topics = [c for c in children[s] if c not in v.get('chain', {})]
        if len(topics) > CHILDREN_MAX:
            problems.append((v['line'], 'TREE', f'#{s} has {len(topics)} children: group them into sections'))
        for page, (before, side, ln, preview) in v.get('chain', {}).items():
            own = slides.get(page)
            if own is None:
                continue
            flow = 'flow-top' if side == 'left' else 'flow-left'
            if flow + '=' not in own['attrs']:
                half = 'half the slide\'s height plus the margin' if side == 'left' else 'half its width plus the margin'
                problems.append((own['line'], 'CHAIN', f'#{page} continues #{before}, whose second half shows over its first: start its flow there ({flow}= {half})'))
            if own['caption'] and not preview:
                problems.append((ln, 'CHAIN', f'#{page} has a caption (step=-1), shown at a stop of #{s} before its visit, so the camera zooms out between #{before} and #{page}: add preview to the include, or drop the caption'))
        if s in included and v['title'] is None and s not in continuing:
            problems.append((v['line'], 'TILE', f'#{s} is a tile without a heading: unless its first view names it (a picture, a word), give it # Title {{.title step=-1}}'))
        for a, b, ln in v.get('arrows', []):
            if a in children[s] and b in children[s]:
                problems.append((ln, 'TILE', f'an arrow between the tiles #{a} and #{b}: the zoom already shows the link; drop it'))

    def depth(s, seen=()):
        if s in seen:
            return 0
        return 1 + max((depth(c, seen + (s,)) for c in children.get(s, []) if c in slides), default=0)
    for root in [s for s in slides if s not in included]:
        d = depth(root) - 1
        if d > DEPTH_MAX:
            problems.append((slides[root]['line'], 'TREE', f'the tree of #{root} is {d} levels deep: keep it to {DEPTH_MAX}'))

    roots = [s for s in slides if s not in included]
    return problems, len(slides), roots


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    total = 0
    for path in argv[1:]:
        problems, count, roots = lint(path)
        problems.sort()
        print(f'{path}: {count} slides, {len(roots)} root(s): {", ".join("#" + r for r in roots)}')
        for ln, code, msg in problems:
            print(f'  {path}:{ln}: {code:7} {msg}')
        if not problems:
            print('  no warning')
        total += len(problems)
    return 1 if total else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
