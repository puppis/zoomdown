---
title: Icons and artwork
description: Choose from 39 built-in icons or import your own SVG. Adjust the size, colors, fill and label.
---

<a class="try" href="tour.html#slide=icons">Open in the tour ↗</a>

ZoomDown includes 39 icons for diagrams, from people and laptops to servers, databases and
documents. Write the icon name first, followed by its attributes.

```zoomdown caption="Three icons in a row: a user labeled Alice, a server labeled web and a database labeled orders."
::: slide {#first-icons width=16 height=2.8}
::: grid {columns=3 justify=center align=center}
[[icon: user label="Alice"]]
[[icon: server label="web"]]
[[icon: database label="orders"]]
:::
:::
```

Use `[[icon: database label="orders"]]` to draw a database with “orders” below it. Position icons
like any other element. A grid puts these three side by side.

## The built-in icons

Choose an icon from the gallery or search the table below it. Put the name after `icon:`, as in
`[[icon: cloud]]`. Open **The markup** to copy a directive.

```zoomdown code=closed caption="The 39 built-in icons, each labeled with its name."
::: styles
icon: size=0.7
:::

::: slide {#all-icons width=16 height=8.6}
::: grid {columns=8 justify=center row-gap=0.4}
[[icon: user label="user"]]
[[icon: users label="users"]]
[[icon: client label="client"]]
[[icon: desktop label="desktop"]]
[[icon: phone label="phone"]]
[[icon: server label="server"]]
[[icon: database label="database"]]
[[icon: cloud label="cloud"]]
[[icon: globe label="globe"]]
[[icon: document label="document"]]
[[icon: folder label="folder"]]
[[icon: message label="message"]]
[[icon: calendar label="calendar"]]
[[icon: chart label="chart"]]
[[icon: check label="check"]]
[[icon: cross label="cross"]]
[[icon: question label="question"]]
[[icon: exclamation label="exclamation"]]
[[icon: info label="info"]]
[[icon: warning label="warning"]]
[[icon: star label="star"]]
[[icon: flag label="flag"]]
[[icon: pin label="pin"]]
[[icon: home label="home"]]
[[icon: download label="download"]]
[[icon: upload label="upload"]]
[[icon: search label="search"]]
[[icon: arrival label="arrival"]]
[[icon: departure label="departure"]]
[[icon: recycle label="recycle"]]
[[icon: trash label="trash"]]
[[icon: key label="key"]]
[[icon: lock label="lock"]]
[[icon: shield label="shield"]]
[[icon: bolt label="bolt"]]
[[icon: gear label="gear"]]
[[icon: gears label="gears"]]
[[icon: puzzle label="puzzle"]]
[[icon: clock label="clock"]]
:::
:::
```

| Group | Icons (write `[[icon: name]]`) |
| --- | --- |
| People and machines | `user`, `users`, `client` (a laptop), `desktop`, `phone`, `server`, `database`, `cloud`, `globe` |
| Files and records | `document`, `folder`, `message` (an envelope), `calendar`, `chart` |
| Marks and places | `check`, `cross`, `question`, `exclamation`, `info`, `warning`, `star`, `flag`, `pin`, `home` |
| Actions and tools | `download`, `upload`, `search`, `arrival`, `departure`, `recycle`, `trash`, `key`, `lock`, `shield`, `bolt`, `gear`, `gears`, `puzzle`, `clock` |

## Size, color and fill of an icon

Set `size` to change the icon height (default 1 unit). The width adjusts to match. The lines use
the text color unless you set `color`. Use `fill-opacity` and `fill-color` for the body, such as a
database cylinder or a document page.

```zoomdown caption="The same database three times: plain, larger and blue, and filled with a light gold."
::: slide {#icon-looks width=16 height=3.2}
::: grid {columns=3 justify=center align=center}
[[icon: database]]
[[icon: database size=1.6 color=BLUE]]
[[icon: database size=1.6 color=GOLD_E fill-opacity=0.3]]
:::
:::
```

The first database uses the defaults. The second is larger and blue. The third has a light fill
that leaves the inner lines visible. Use `stroke-width` to adjust line thickness.

## Labels on icons

A `label` appears below the icon in slightly smaller type. Set `label-side` to `above`, `left` or
`right` to move it. Use `label-color` and `font-size` for its color and size.

An icon and its label share one bounding box. The flow, rows and grids reserve space for both. The
attributes `x`, `y` and `at=` also position both together. For a shape, these attributes position
only the drawing.

## Arrows between icons

Icons work as ends of arrows and lines, like shapes:

```zoomdown
::: slide {#icon-arrows width=16 height=2.8}
::: grid {columns=3 justify=center align=center}
[[icon: client #laptop label="browser"]]
[[icon: server #web label="web"]]
[[icon: database #db label="orders"]]
:::

[[arrow: #laptop -> #web, label="HTTPS"]]
[[arrow: #web -> #db, label="SQL"]]
:::
```

Arrows connect to the edge of the drawing’s bounding box. They pass above the labels in this
example.

## The same look for every icon

A style named `icon` applies to all icons. For one type, use `icon-` followed by the icon name.

```markdown
::: styles
icon: fill-opacity=0.15
icon-database: color=GOLD_E
:::
```

## Symbols of your own

To use your own symbol, draw it in any editor that exports SVG.

1. Convert text to outlines (paths) before exporting. ZoomDown doesn’t display SVG text.
2. Save the SVG in the deck’s `artworks` folder, for example as `artworks/rocket.svg`.
3. Use `[[artwork: …]]` with the filename, omitting `.svg`.

```markdown
[[artwork: rocket size=1.6 label="our launcher"]]
```

Position and label an artwork like an icon. Use `size` to set its height. An SVG keeps its original
colors unless you use `currentColor`. Here’s a small example for `rocket.svg`.

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 80">
  <path d="M20 2 L32 26 L32 62 L8 62 L8 26 Z" fill="none" stroke="currentColor" stroke-width="3"/>
  <path d="M12 62 L20 78 L28 62 Z" fill="orange"/>
</svg>
```

The first `path` outlines the rocket in `currentColor`, which takes its value from the directive.
The second draws the flame in a fixed orange.

- `[[artwork: rocket]]` uses the deck’s text color for the body and orange for the flame.
- `[[artwork: rocket color=BLUE]]` turns the body blue and keeps the flame orange.

Use `currentColor` only for parts you want to recolor with `color=`. If your drawing program lacks
this option, edit the SVG in a text editor, as in `stroke="currentColor"` above.

You can also [draw an artwork in TypeScript](extending.html) by putting `rocket.ts` in the same
folder in place of the SVG. See `ArtworkModule` in the [API manual](api.html) for the required
exports.

All the attributes of icons and artworks are in the markup manual:
[`[[icon]]` and `[[artwork]]`](manual-markup.html#icon-and-artwork).
