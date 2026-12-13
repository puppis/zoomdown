import { beforeAll, describe, expect, it } from 'vitest';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, GroupSpec } from '../src/markup/ast';
import { element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

describe('a group', () => {
  it('counts a shape that draws nothing in its box', async () => {
    const built = await slide('', 'Above {#above}\n\n::: group {#g below=#above}\n[[rectangle: at=top-left:(0,0) width=4 height=4 stroke-width=0]]\n[[dot: at=center:(1,0.1) radius=0.1]]\n:::\n\nBelow {#below below=#g}');
    expect(element(built, 'g').getHeight()).toBeCloseTo(4, 1);
    expect(element(built, 'below').getTop()[1]).toBeLessThan(element(built, 'g').getBottom()[1]);
  });

  it("lets its graph be named from outside it by the graph's own id", async () => {
    const source = '::: group {x=2 y=2}\n::: graph {#g x=0 y=0}\na (0,0)\nb (2,0)\na -> b\n:::\n:::\n\nunder the graph {#u below=#g}';
    const parsed = new MarkupParser().parse(`::: slide {#s}\n${source}\n:::`);
    expect((parsed.slides[0].items.find((item) => item instanceof ElementSpec && item.id === 'u') as ElementSpec).attributes.below).toBe('#element-1.g');
    const built = await slide('', source);
    expect(element(built, 'u').getTop()[1]).toBeLessThan(element(built, 'element-1.g.a').getBottom()[1]);
  });

  it('takes images on lines of their own, one after the other, as one image each', () => {
    const group = new MarkupParser().parse('::: slide {#s}\n::: group\n![A](a.png){width=1 at=center:(2,2)}\n![B](b.png){#b width=1 at=center:(4,2)}\n:::\n:::').slides[0].items[0] as GroupSpec;
    const images = group.items as ElementSpec[];
    expect(images.map((image) => [image.kind, image.source, image.line, image.attributes.at])).toEqual([['image', 'a.png', 3, 'center:(2,2)'], ['image', 'b.png', 4, 'center:(4,2)']]);
    expect(images[1].id).toBe('b');
  });
});
