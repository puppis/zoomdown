---
title: Icons and artwork
description: Ready-made symbols for diagrams (people, computers, servers, databases, files, marks and tools) with their size, colors, fill and label, and symbols of your own from SVG files.
---

<a class="try" href="tour.html#slide=icons">Open in the tour ↗</a>

Diagrams of systems keep needing the same symbols: a person, a laptop, a server, a database, a
document. ZoomDown has 39 of them built in. An icon is a directive, like a shape: its name comes
first, then its attributes.

```zoomdown caption="Three icons in a row: a user labeled Alice, a server labeled web and a database labeled orders."
::: slide {#first-icons width=16 height=2.8}
::: grid {columns=3 justify=center align=center}
[[icon: user label="Alice"]]
[[icon: server label="web"]]
[[icon: database label="orders"]]
:::
:::
```

`[[icon: database label="orders"]]` draws a database with the text "orders" under it. An icon is
placed like any other element: here a grid puts the three side by side.

## The built-in icons

Every icon, with its name. To use one, write its name after `icon:`, as in `[[icon: cloud]]`.
"The markup" under the gallery holds the directive of each icon, ready to copy, and the table
after it lists the names as text, to search the page for one.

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

`size` is the height of an icon, 1 unit by default; its width follows the symbol. `color` is the
color of its lines, the text color by default. `fill-opacity` fills its body (the cylinder of a
database, the page of a document), and `fill-color` gives the fill a color of its own.

```zoomdown caption="The same database three times: plain, larger and blue, and filled with a light gold."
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

An icon and its label are placed together, as one box: `x`, `y` and `at=` place the box around
both, and the flow, a row or a grid makes room for both. A shape, by contrast, is placed by
`x`, `y` and `at=` as if it had no labels.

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

An arrow meets the symbol itself, on the box around the drawing, not the box around the drawing
and its label: the arrows above run from drawing to drawing, above the labels.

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
program, in three steps:

1. Turn any text of the drawing into outlines (paths) in your drawing program before you export
   it: text inside an SVG file is not shown, as for pictures.
2. Save it in a folder called `artworks` inside the deck's folder, as `artworks/rocket.svg`.
3. Place it with `[[artwork: …]]`, by the name of the file without `.svg`:

```markdown
[[artwork: rocket size=1.6 label="our launcher"]]
```

An artwork is placed and labeled like an icon, and `size` sets its height. It keeps the colors of
the drawing, with one exception that lets one drawing serve in several colors. Here is a small
`rocket.svg`, as a text editor shows it:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 80">
  <path d="M20 2 L32 26 L32 62 L8 62 L8 26 Z" fill="none" stroke="currentColor" stroke-width="3"/>
  <path d="M12 62 L20 78 L28 62 Z" fill="orange"/>
</svg>
```

The first `path` is the body of the rocket, an outline painted in `currentColor`. The second is
its flame, filled in orange. `currentColor` is not a color of its own: it stands for the color of
the directive. So:

- `[[artwork: rocket]]` draws the body in the text color of the deck, and the flame orange;
- `[[artwork: rocket color=BLUE]]` draws the body blue, and the flame still orange.

Paint in `currentColor` what should follow `color=`, and in a fixed color what should not. If your
drawing program has no way to choose `currentColor`, open the SVG file in a text editor and write
it in place of a color, as in `stroke="currentColor"` above.

An artwork can also be drawn by a small program, a file `rocket.ts` in the same folder instead of
the SVG file. Such programs are the subject of
[Reusing markup and extending a deck](extending.html), at the end of this guide, and what an
artwork program exports is in the [API manual](api.html), under `ArtworkModule`.

All the attributes of icons and artworks are in the markup manual:
[`[[icon]]` and `[[artwork]]`](manual-markup.html#icon-and-artwork).
