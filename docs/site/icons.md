---
title: Icons and artwork
description: Ready-made symbols for diagrams (people, computers, servers, databases, files, marks and tools) with their size, colors, fill and label, and symbols of your own from SVG files.
---

<a class="try" href="tour.html#slide=icons">Open in the tour ↗</a>

Diagrams of systems keep needing the same symbols: a person, a laptop, a server, a database, a
document. ZoomDown has 39 of them built in. An icon is a directive, like a shape: its name comes
first, then its attributes.

```zoomdown
::: slide {#first-icons width=16 height=2.8}
::: grid {columns=3 justify=center align=center}
[[icon: user label="Alice"]]
[[icon: server label="web"]]
[[icon: database label="orders"]]
:::
:::
```

`[[icon: database label="orders"]]` draws a database with the text "orders" under it. An icon is
placed like a shape: here a grid puts the three side by side.

## The built-in icons

Every icon, with its name:

```zoomdown code=closed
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

| Group | Icons |
| --- | --- |
| People and machines | `user`, `users`, `client` (a laptop), `desktop`, `phone`, `server`, `database`, `cloud`, `globe` |
| Files and records | `document`, `folder`, `message` (an envelope), `calendar`, `chart` |
| Marks and places | `check`, `cross`, `question`, `exclamation`, `info`, `warning`, `star`, `flag`, `pin`, `home` |
| Actions and tools | `download`, `upload`, `search`, `arrival`, `departure`, `recycle`, `trash`, `key`, `lock`, `shield`, `bolt`, `gear`, `gears`, `puzzle`, `clock` |

## Size, color and fill of an icon

`size` is the height of an icon, 1 unit by default; its width follows the symbol. `color` is the
color of its lines, the text color by default. `fill-opacity` fills its body (the cylinder of a
database, the page of a document), and `fill-color` gives the fill a color of its own.

```zoomdown
::: slide {#icon-looks width=16 height=3.2}
::: grid {columns=3 justify=center align=center}
[[icon: database]]
[[icon: database size=1.6 color=BLUE]]
[[icon: database size=1.6 color=GOLD_E fill-opacity=0.3]]
:::
:::
```

The first database has the default look. The second is larger and blue. The third is filled
lightly with its own color: the lines inside it stay lines. `stroke-width` makes the lines
thicker, as on shapes.

## Labels on icons

`label` writes a text under the icon, a little smaller than the text of the slide. `label-side`
puts it `above`, `left` or `right` instead of `below`. `label-color` gives it a color of its own,
and `font-size` makes it larger or smaller.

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

An arrow meets an icon on the box around the symbol and its label together.

## The same look for every icon

A style named `icon` applies to every icon, and a style named `icon-` followed by an icon's name to
the icons of that name:

```markdown
::: styles
icon: fill-opacity=0.15
icon-database: color=GOLD_E
:::
```

## Symbols of your own

When the built-in icons are not enough, draw your own symbol as an SVG file, in any drawing
program. Put it in a folder called `artworks` next to the deck, as `artworks/rocket.svg`, and
place it with `[[artwork: …]]`:

```markdown
[[artwork: rocket size=1.6 label="our launcher"]]
```

An artwork is placed and labeled like an icon, and `size` sets its height. It keeps the colors of
the drawing, except the parts painted in `currentColor` (a color name that SVG files may use):
those take the `color` of the directive, or the text color without one.

An artwork can also be drawn by a small program, a file `rocket.ts` in the same folder instead of
the SVG file. Such programs are the subject of
[Reusing markup and extending a deck](extending.html), at the end of this guide, and what an
artwork program exports is in the [API manual](api.html), under `ArtworkModule`.

All the attributes of icons and artworks are in the markup manual:
[`[[icon]]` and `[[artwork]]`](manual-markup.html#icon-and-artwork).
