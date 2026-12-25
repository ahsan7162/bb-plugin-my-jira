# Jira Board: design system

The single source for how the plugin looks and moves. The values live as class strings in `parts.tsx`
(Tailwind finds classes by scanning source, so they stay literal); this file says what each one means.
First validated 2026-10-30. Reworked 2026-12-24 on the user's ask: livelier and clearer, like My PRs, without visual clutter.

## Visual thesis

A calm, airy, rounded panel on bb's own neutrals and font. One picture leads each page: the status bar on the list,
the track on a ticket. Everything else is words and space. Colour appears only to carry meaning, once per dimension:
how far along a ticket is (its ring), what kind it is (its glyph), and a priority only when it is unusual. Chrome stays
neutral; no box around something that space can set apart. bb's primary colour marks the open row and fills Connect
Jira. Amber means stuck or a warning, bb's destructive tone an error.

## How far along (`stageOf` in filters.ts, `STAGE` and `Ring` in parts.tsx)

Jira only says to do, in progress or done, and some workflows file "Ready for QA" under to do. So the status name
decides, and the ring shows it: empty (to do), half (worked on), three quarters (review, QA, release), a pause in amber
(blocked, on hold, waiting), a check (done). Lists read in that order of RANK: worked on, checked, stuck, to do, done.
The words are always Jira's own; only the ring is ours.

## The list

- Two quiet rows of controls: site, search, Create ticket and refresh; then Open / Done, Type, Clear filters (only when
  something is on), Group by and the shortcuts. Disconnect is in the site menu, Collapse all in Group by.
- **Status bar** (`StatusBar`): every status, each as wide as its share of the tickets. It is the status filter: click one
  or more, the rest fade. It is 4px thin and 70% strong until you touch it.
- **Row** (`Row`), the same at every width: the ring (click it to move the ticket) | the title in full, two lines at
  most, over one muted line of type glyph, key and parent | an unusual priority and the age. The age gives way to Open
  in Jira on hover or keyboard focus. The status is written out only where the heading does not name it.
- Medium priority stays off the rows: it is the usual one, and a mark on every row says nothing. The ticket shows it.
- Parent: a subtask names its task, a task its epic, an epic its initiative; on a board, the ancestor that put it there
  ("via …"). Its glyph is muted: the type colour belongs to the ticket.
- Groups are plain headings over one surface (`ROWS`). Space parts the rows, not lines.

## The ticket

- A bar that stays in reach: Close, Up to its parent, Open in Jira, position, previous and next.
- Lineage, title, and one sentence with its key, kind, project, who made it and when it last changed.
- **Track**: to do, in progress, done, filled as far as the ticket got. The stop it is at is the status itself, and the
  button that moves it, with one fact beside it: how long it has been there. Status and priority are each shown once.
- One row: assignee (a button), priority, labels. Under it, only when there are any, the pull requests and tickets its
  text mentions, as outlined chips: outlined opens something, filled (labels) does not.
- Description, children, activity: a heading, a hairline and space, no cards. Text is 75 characters wide at most.
- **Chapters**: a description of 1,500 characters or more with three headings of its own is a list of them, one line
  each: the heading, then how its text starts. The first is open. An open one keeps its heading under the bar while you
  read. "Open all" stays on through Previous and Next. Anything else folds when long (420px, comments 260px).
- Children say "1 of 4 done" over one piece per child.
- **Activity**: comments and status moves, oldest first. Moves with no comment between them are one muted line behind a
  small neutral dot; no rings, the history doesn't say which stage an old status was.

## Interaction thesis

Quick and soft, and things move only when something really changed. Moving a ticket is the signature: its row travels to
its new group, the status bar and the track fill to match; finishing one draws the check and a line through its title.
When it ends up out of sight or leaves the list, a note at the bottom says so. A new list arrives row by row, once. The tab thumb slides to the tab you pick.
Hovering a row tints it; hovering a ring grows it. Nothing moves on scroll, on typing or on a re-read.

Forbidden: bounce or elastic springs, scroll reveals, parallax, glows, tinted headers, anything over 300ms, endless
motion other than real loading.

Reduced motion (`prefers-reduced-motion: reduce`): fades only; no slide, travel, pop, growth or spin.

## Tokens

### Host-owned (never restyled)
`--background`, `--card`, `--border`, `--muted`, `--muted-foreground`, `--foreground`, `--primary`,
`--ring`, `--destructive`, and the font. Dark mode follows the OS colour scheme, as bb compiles `dark:`.

### How far along (`STAGE` in parts.tsx)
| Stage | Ring | Pill |
|---|---|---|
| To do | slate-500 / dark slate-400, empty | slate-500/15, slate-700 / dark slate-300 |
| Worked on | sky-600 / dark sky-400, half | sky-500/15, sky-800 / dark sky-200 |
| Being checked | sky-600 / dark sky-400, three quarters | the same sky |
| Stuck | amber-700 / dark amber-400, a pause | amber-500/15, amber-800 / dark amber-200 |
| Done | emerald-700 / dark emerald-400, filled with a check | emerald-500/15, emerald-800 / dark emerald-200 |

### Issue type (`TYPES`): chip `X-500/15` with `X-700 / dark X-300`, glyph text `X-600 / dark X-400`
(amber and green `X-700` in light, for contrast)
Initiative amber (Star), Epic violet (Layers), Story green (AlignLeft), Task blue (Check), Bug red (Bug),
Security rose (SecurityCheck), Subtask cyan (ChildThread). Boards are teal, like a type (Columns2).

### Priority (`PRIO`)
| Level | Look | Colour |
|---|---|---|
| Highest | tag, double chevron up | red-500/15, red-700 / dark red-300 |
| High | text, chevron up | orange-800 / dark orange-400 |
| Medium | text, equals; on the ticket only | muted |
| Low | text, chevron down | sky-700 / dark sky-400 |
| Lowest | text, double chevron down | slate-600 / dark slate-400 |

### Group headings
Plain text (14px semibold, nested 13px medium), no band; the colour is the heading's glyph: status ring, initiative or
epic chip, teal board icon. Rows of a group sit in one surface (`ROWS`: bg-card, hairline border, 6px inside).

### Contrast (measured on bb, both themes)
Text 4.5:1 or more, glyphs 3:1 or more. The chevrons between parents are decoration and lighter.

### Type
bb's sans, no custom face (the panel lives inside bb). 20px semibold ticket titles (`text-xl`), 15px medium
summaries, 12px muted meta (`text-xs text-muted-foreground`), monospace only for
issue keys.

### Spacing (4px grid)
Rows 12px tall padding by 16px wide; 8px from a heading to its rows; 16px between nested groups; 24px between
groups, around the page and around a ticket's sections.

### Shape and depth
16px row surfaces and menus (`rounded-2xl`), 12px rows and menu items (`rounded-xl`), 8px icon chips (`rounded-lg`),
6px priority tags (`rounded-md`), round pills, chips and controls (`rounded-full`). Hairline borders
(`border-border/60`). Flat surfaces; the selected row gets `bg-muted/60` and a 3px primary bar on its left;
menus `shadow-lg shadow-black/10`.

### Motion (`ENTER`, `EASE`, `arrive`, `useGlide` in parts.tsx)
| Token | Value | Used for |
|---|---|---|
| fast | 120ms | hover tint, ring growth, chevrons, age to link, filter state |
| enter | 200ms | ticket pane, a chapter's text, menus, rows arriving, the selected row's bar, status pop |
| travel | 300ms | a row to its new group, tab thumb, status bar, track, ring fill, the line through a finished title |
| ease | `cubic-bezier(0.2, 0, 0, 1)` | everything |
| arrive | 25ms per row, 250ms at most, a 4px rise | rows of a new list |
| pane slide | 8px from the right (`slide-in-from-right-2`) | ticket pane |
| menu drop | 4px (`slide-in-from-top-1`) | status menu, assignee picker, menus, shortcut list |

## Components
Ring, Avatar (neutral initials), PriorityMark / PriorityCue, TypeChip, Crumb / Lineage, NodeTitle, Seg (tabs with a
sliding thumb), StatusBar, FilterMenu, useMenu (site, Type and Group by menus), Row, Section (plain collapsible heading),
StatusPill + MenuPanel (status change; a pill, or the ring alone), Empty, Problem, Warning, Tiles (skeleton rows), Kbd;
in detail.tsx Track, Pieces, Fold, Description (chapters), Mentioned, Activity, CopyKey. Every interactive one has hover, focus-visible ring, active and disabled states and a
pointer cursor.
