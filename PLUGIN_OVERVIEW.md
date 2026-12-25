## What you get

- **Open** and **Done** tabs: everything assigned to you, 50 per page with
  Previous/Next and a total count.
- A calm list: each row has its full title, key, epic and age, and a priority
  when it is unusual. Sections are stacked in workflow order.
- **A ring on every ticket** shows how far along it is: empty, half, three
  quarters for review and QA, a pause when it is blocked, a check when done.
  Click it to move the ticket through your workflow; the row slides to its new
  group.
- **A status bar that filters**: every status, as wide as its share of your
  tickets. Pick several, and combine them with the **Type** menu (Task, Bug,
  Story…).
- **Search** by key, words or epic. Typing a key that isn't in the list offers
  to open it anyway.
- **Group by** (a menu)
  - **Status**, in workflow order.
  - **Hierarchy**, by initiative (epics nested inside) or by epic, like a Jira
    board's swimlanes, worked out by walking each ticket's parent chain
    (subtask → task → epic → initiative and above).
  - **Board**: the Jira boards that list each ticket. A ticket no board lists
    directly inherits its nearest parent's board, marked "via …".
  Every group collapses; Collapse all / Expand all is in the same menu.
- **Side by side**: on a wide pane a ticket opens beside the list, each with
  its own scroll, with Previous / Next through the list and Up to its parent.
  On a narrow pane it gets its own page, and Back returns to the same spot.
- The ticket: its lineage as links, a track from to do to done with how long it
  has been where it is, people, dates, priority, labels, and its children (an
  initiative's epics, an epic's issues, a task's subtasks) with how many are
  done.
- A long description is a list of its own headings with a line of each. Open
  the parts you need, or all of them.
- Pull requests and other tickets mentioned in the text and comments sit at the
  top, and comments and status moves read as one story.
- Click the assignee to assign, reassign or unassign the ticket.
- **Keyboard** (when the panel has focus): J/K or arrows to move, Enter to
  open, [ and ] for previous/next, U for the parent, S to change status,
  / to search, Esc to close, ? for the list.
- Calm colour that means something, and motion only when something changed.
  Light and dark themes; follows your reduced-motion setting.
- **Create ticket** opens your Jira boards in the browser; every ticket and
  board links to Jira.
- **Any Jira Cloud site**: if your account grants several, switch between them
  in the site menu at the top. Disconnect is there too.

## How it works

Click **Connect Jira** and approve access in your browser; there is nothing to
configure. To add another site later, Disconnect, then Connect again and grant
both. The plugin signs in through Atlassian's Rovo MCP server
(mcp.atlassian.com, v2), registering itself automatically. The refresh token is
stored in a secret plugin setting on the BB server; the access token is kept
in memory only. Requests go from the BB server to mcp.atlassian.com, and
nothing else leaves your machine.

## Requirements

- Jira Cloud, with the Atlassian Rovo MCP server allowed for your
  organization (it is if Claude or other AI tools can already reach your Jira).
