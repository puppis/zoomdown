import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder } from '../src/markup/slide';
import { Presenter, PresenterConfig, type SlideContext } from '../src/runtime';
import type { Slide } from '../src/slides';

/** A parent p with two children a and b; a has a step of its own. */
const markup = (parent: string, a = '', b = '') => new SlideBuilder().build(new MarkupParser().parse(
  `::: slide {#p}\n${parent}\n:::\n::: slide {#a ${a}}\n[[dot: #a1 x=0 y=0]]\n[[dot: #a2 x=1 y=0 step=1]]\n:::\n::: slide {#b ${b}}\n[[dot: #b1 x=0 y=0]]\n:::`,
));

async function recorded(root: Slide): Promise<{ presenter: Presenter; slide: (name: string) => Slide }> {
  const presenter = new Presenter({ config: new PresenterConfig({}) });
  await presenter.play(root);
  const slide = (name: string) => [...presenter.contexts.keys()].find((s) => s.name === name) as Slide;
  return { presenter, slide };
}

const names = (slides: ReadonlySet<Slide>) => [...slides].map((s) => s.name).sort();

describe('the versions of a slide', () => {
  it('change exactly at the stops that change its drawing: before its visit, during it, after it', async () => {
    const { presenter, slide } = await recorded(markup('[[include: #a step=3]]\n[[dot: #mid x=0 y=-2 step=4]]\n[[include: #b step=6]]'));
    const history = presenter.history;
    // 0 p:entry, 1 a:entry, 2 a's step, 3 back on p, 4 p's step, 5 b:entry, 6 back on p.
    expect(history.clips.map((clip) => `${clip.slide?.name}:${clip.kind}`)).toEqual(['p:entry', 'a:entry', 'a:program', 'p:return', 'p:program', 'b:entry', 'p:return']);
    const versions = (name: string) => history.clips.map((_, i) => history.versionAt(slide(name), i));
    // a: its tile before the visit, its content on entry, its own step; then the same to the end.
    expect(history.versionAt(slide('a'), -1)).toBe(-1);
    expect(versions('a')).toEqual([-1, 1, 2, 2, 2, 2, 2]);
    // b: the same until its entry.
    expect(versions('b')).toEqual([-1, -1, -1, -1, -1, 5, 5]);
    // p: its own step only; the visits of its children change them, not p.
    expect(versions('p')).toEqual([-1, -1, -1, -1, 4, 4, 4]);
  });

  it('are those of the slides a clip changes while it plays, its camera\'s source and destination among them', async () => {
    const { presenter } = await recorded(markup('[[include: #a step=3]]\n[[dot: #mid x=0 y=-2 step=4]]\n[[include: #b step=6]]'));
    const history = presenter.history;
    expect(history.clips.map((_, i) => names(history.liveSlides(i)))).toEqual([
      // The deck's first stop changes nothing.
      [], ['a', 'p'], ['a'], ['a', 'p'], ['p'], ['b', 'p'], ['b', 'p'],
    ]);
    // Every slide a clip leaves alone shows the same version on both sides of it.
    for (let i = 1; i < history.clips.length; i++) {
      for (const s of presenter.contexts.keys()) {
        if (!history.liveSlides(i).has(s)) expect(history.versionAt(s, i - 1), `${s.name} at ${i}`).toBe(history.versionAt(s, i));
      }
    }
  });

  it('count a caption revealed before the visit (step=-1) as a version of its own, and its reveal as changing the child', async () => {
    const deck = new SlideBuilder().build(new MarkupParser().parse(
      '::: slide {#p}\n[[include: #a step=2]]\n:::\n::: slide {#a}\n[[dot: #cap x=0 y=1 step=-1]]\n[[dot: #a1 x=0 y=0]]\n:::',
    ));
    const { presenter, slide } = await recorded(deck);
    const history = presenter.history;
    const kinds = history.clips.map((clip) => clip.ops.map((op) => op.constructor.name).join('+'));
    const reveal = kinds.indexOf('RevealOp');
    expect(reveal).toBeGreaterThan(0);
    expect(history.liveSlides(reveal).has(slide('a'))).toBe(true);
    expect(history.versionAt(slide('a'), reveal - 1)).not.toBe(history.versionAt(slide('a'), reveal));
  });

  it('are followed by the scene: a restored stop is what it shows, until a clip plays from it', async () => {
    const { presenter } = await recorded(markup('[[include: #a step=3]]\n[[include: #b step=6]]'));
    expect(presenter.sceneStop).toBe(null);
    presenter.history.restore(2);
    expect(presenter.sceneStop).toBe(2);
    expect(presenter.sceneClip).toBe(null);
  });
});

describe('a slide drawn from a picture', () => {
  it('shows the picture instead of its members and overlays, and draws them again without it', async () => {
    const { presenter, slide } = await recorded(markup('[[include: #a step=3]]\n[[include: #b step=6]]'));
    const display = (presenter.contexts.get(slide('a')) as SlideContext).display;
    expect(display.picture).toBe(null);
    const picture = { texture: new THREE.Texture(), rect: { left: -2, bottom: -1, right: 4, top: 3 } };
    display.usePicture(picture);
    expect(display.picture).toBe(picture);
    expect(display.contentGroup.visible).toBe(false);
    expect(display.overlayGroup.visible).toBe(false);
    const mesh = display.group.children.find((child) => (child as THREE.Mesh).isMesh && child.visible) as THREE.Mesh;
    // The picture covers its rectangle of the slide, in the slide's own units.
    expect([mesh.position.x, mesh.position.y, mesh.scale.x, mesh.scale.y]).toEqual([1, 1, 6, 4]);
    display.usePicture(null);
    expect(mesh.visible).toBe(false);
    expect(display.overlayGroup.visible).toBe(true);
  });

  it('draws every slide inside it: the presenter leaves those out, and only those', async () => {
    const deck = new SlideBuilder().build(new MarkupParser().parse(
      '::: slide {#p}\n[[include: #a step=1]]\n[[include: #b step=2]]\n:::\n::: slide {#a}\n[[dot: #a1 x=0 y=0]]\n[[include: #c step=1]]\n:::\n::: slide {#c}\n[[dot: #c1 x=0 y=0]]\n:::\n::: slide {#b}\n[[dot: #b1 x=0 y=0]]\n:::',
    ));
    const { presenter, slide } = await recorded(deck);
    presenter.history.restore(0);
    const picture = { texture: new THREE.Texture(), rect: { left: -1, bottom: -1, right: 1, top: 1 } };
    presenter.pictureFor = (ctx) => (ctx.slide === slide('a') ? picture : null);
    const camera = presenter.camera;
    const half = camera.width;
    presenter.prepareRender(800, 450, { min: [camera.center[0] - half, camera.center[1] - half, 0], max: [camera.center[0] + half, camera.center[1] + half, 0] }, camera.width);
    const state = (name: string) => {
      const display = (presenter.contexts.get(slide(name)) as SlideContext).display;
      return { picture: display.picture !== null, covered: display.covered };
    };
    expect(state('a')).toEqual({ picture: true, covered: false });
    expect(state('c')).toEqual({ picture: false, covered: true });
    expect(state('b')).toEqual({ picture: false, covered: false });
    expect(state('p')).toEqual({ picture: false, covered: false });
    // Without pictures every slide draws itself again.
    presenter.pictureFor = null;
    presenter.prepareRender(800, 450, { min: [-100, -100, 0], max: [100, 100, 0] }, camera.width);
    expect(['a', 'b', 'c', 'p'].map((name) => state(name))).toEqual(Array(4).fill({ picture: false, covered: false }));
  });
});
