import { beforeAll, describe, expect, it } from 'vitest';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { Presenter, PresenterConfig } from '../src/runtime';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`);
async function built(body: string): Promise<MarkupSlide> {
  const s = new SlideBuilder().build(parse(body)) as MarkupSlide;
  await new Presenter({ config: new PresenterConfig({}) }).play(s);
  return s;
}

/** A rectangle #m two groups deep, the groups placed away from the origin. */
const NESTED = '::: group {#g x=2 y=1}\n::: group {#inner x=0.5 y=-0.5}\n[[rectangle: #m x=0 y=0 width=1 height=0.5]]\n:::\n:::';

describe('a reference to an element inside a group', () => {
  it('places an element against it where its groups put it', async () => {
    const s = await built(`${NESTED}\n\n[[rectangle: #u below=#m left-aligned=#m buff=0.2 width=2 height=0.3]]`);
    const m = element(s, 'm');
    const u = element(s, 'u');
    expect(u.getTop()[1]).toBeCloseTo(m.getBottom()[1] - 0.2, 6);
    expect(u.getLeft()[0]).toBeCloseTo(m.getLeft()[0], 6);
  });

  it('waits for the group, even when written before it', async () => {
    const s = await built(`[[rectangle: #u below=#m left-aligned=#m buff=0.2 width=2 height=0.3]]\n\n${NESTED}`);
    expect(element(s, 'u').getTop()[1]).toBeCloseTo(element(s, 'm').getBottom()[1] - 0.2, 6);
  });

  it('serves at= and an element of another group placed against it', async () => {
    const s = await built(`${NESTED}\n\n[x]{#label at=top:#m.bottom}\n\n::: group {#other below=#m buff=1}\n[[rectangle: x=0 y=0 width=1 height=0.5]]\n:::`);
    const m = element(s, 'm');
    expect(element(s, 'label').getTop()[1]).toBeCloseTo(m.getBottom()[1], 6);
    expect(element(s, 'other').getTop()[1]).toBeCloseTo(m.getBottom()[1] - 1, 6);
  });

  it('serves the endpoints of an arrow', () => {
    expect(() => new SlideBuilder().build(parse(`${NESTED}\n\n[[rectangle: #o x=-4 y=0 width=1 height=0.5]]\n[[arrow: #o -> #m]]`))).not.toThrow();
  });

  it('is made from inside a neighbouring group placed by its origin at a point, refused otherwise', () => {
    expect(() => new SlideBuilder().build(parse(`${NESTED}\n\n::: group {#h x=5 y=4}\n[x]{below=#m}\n:::`))).not.toThrow();
    expect(() => new SlideBuilder().build(parse(`${NESTED}\n\n::: group {#h}\n[x]{below=#m}\n:::`))).toThrow(/#m is outside the group #h, which must then stand by its origin at a point/);
  });

  it('is a cycle when a group is placed against its own member', () => {
    expect(() => new SlideBuilder().build(parse('::: group {#g below=#m}\n[[rectangle: #m x=0 y=0 width=1 height=0.5]]\n:::'))).toThrow(/cycle involving #g/);
  });
});
