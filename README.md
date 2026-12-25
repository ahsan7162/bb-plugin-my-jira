# Jira Board for bb

The Jira tickets assigned to you, in a calm list you can filter, group and work through without
leaving [bb](https://getbb.app).



https://github.com/user-attachments/assets/8cf74bd1-b91e-4c04-9c8e-295c257c0519



```
bb plugin install git:https://github.com/ahsan7162/bb-plugin-my-jira.git@^0.5.0
```

Or install **Jira Board** from bb's plugin store. Click **Connect Jira** and sign in with Atlassian
in the browser; there is nothing to configure. See [Requirements](#requirements).

<img width="3200" height="2000" alt="The list: a ring for every ticket and a bar of statuses" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/1-list.webp" />

<img width="3200" height="2000" alt="A ticket beside the list, its long description as a list of headings" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/2-ticket.webp" />

<img width="3200" height="2000" alt="Comments and status moves in one list" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/3-activity.webp" />

<img width="3200" height="2000" alt="Moving a ticket from the list" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/4-status.webp" />

<img width="3200" height="2000" alt="Picking a new assignee" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/5-assign.webp" />

<img width="3200" height="2000" alt="Grouped by initiative and epic" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/6-hierarchy.webp" />

<img width="3200" height="2000" alt="Grouped by board" src="https://github.com/ahsan7162/bb-plugin-my-jira/releases/download/v0.5.1/7-board.webp" />





## What you get

- **Your tickets in one tab.** A **My Tickets** page in the bb rail with **Open** and **Done**,
  50 per page. Each row has its full title, key, epic and age, and a priority when it is unusual.
- **See how far along everything is.** Each ticket starts with a ring: empty, half, three quarters
  for review and QA, a pause when it is blocked, a check when it is done.
- **A status bar that filters.** Every status, as wide as its share of your tickets. Click one or
  more; combine with the **Type** menu. Search by key, words or epic; type a key that isn't in the
  list to open it anyway.
- **Group by** status, initiative then epic, epic, or board. Board grouping finds which of your
  boards list each ticket; a ticket no board lists inherits its parent's board ("via …"). The same
  menu collapses or expands every group.
- **Open a ticket beside the list.** Its lineage, how far it got and since when, people, and its
  children with how many are done. Previous / Next through the list and Up to its parent. Narrow
  panes give it its own page.
- **Read long tickets in parts.** A long description becomes a list of its own headings with a line
  of each; open the ones you need, or all of them.
- **Find what a ticket talks about.** The pull requests and other tickets mentioned in its text and
  comments sit at the top. The ticket's own key, under its title, copies itself when you click it.
- **See what happened.** Comments and status moves in one story, oldest first.
- **Change statuses in place.** Click a ring to see the moves your workflow allows. The ticket
  slides to its new group.
- **Assign or reassign.** In an open ticket, click the assignee to search the people Jira lets you
  assign it to, or unassign it.
- **Create in Jira.** **Create ticket** opens your Jira boards in the browser.
- **Move by keyboard.** J / K to move, Enter to open, [ and ] for previous / next, U for the
  parent, S to change status, / to search, ? for the list.
- **Any Jira Cloud site.** If your account grants several, switch in the site menu at the top.
  Disconnect is there too.

## Requirements

- Jira Cloud. Jira Data Center and Server are not supported.
- Your organization must allow Atlassian's Rovo MCP server (it does if Claude or other AI tools
  can already reach your Jira).

## How it works

The plugin signs in through Atlassian's Rovo MCP server (`mcp.atlassian.com/v2/mcp`). Its OAuth
server supports dynamic client registration and PKCE, so each install registers itself on the
first **Connect Jira**: no app to create, no shared secret in the code. The refresh token is kept
in a secret plugin setting on the machine running bb; the access token only in memory. Requests go
from bb to Atlassian, and nowhere else. Disconnect removes the token.

To add another site later, Disconnect, then Connect again and grant both.

## Develop

```
npm install
bb plugin install .
bb plugin dev        # rebuild and reload on save
npm test && npm run typecheck
```

- `server.ts`: OAuth (`auth_start`, `/oauth/callback`, token refresh), site switching, and the
  RPCs for tickets, a ticket's detail, boards, status changes and assignment.
- `jira.ts`: pure helpers that read Atlassian's replies; `filters.ts`: the list's rules (filters,
  priorities, groupings) and how a ticket's text and history are read. Both are covered by `jira.test.ts`.
- `app.tsx` (the list), `detail.tsx` (one ticket), `parts.tsx` (shared pieces; the design system
  is in `MASTER.md`).
- `repo.test.ts` keeps media and files over 1 MB out of every branch and tag, because bb clones
  the whole repository on install. Put README images in as GitHub attachments, never in git.

## License

MIT
