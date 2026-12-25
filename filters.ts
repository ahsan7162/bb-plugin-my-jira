// Pure list rules shared by the page and the tests. No zod here, so it stays out of the page bundle.
import type { IssueNode, Ticket } from "./jira";

/** Jira project key + number, e.g. ABC-123. Goes into URL paths and JQL, so the server checks it too. */
export const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;

export type Priority = "highest" | "high" | "medium" | "low" | "lowest";

/** A Jira priority name ("P1 - High", "Blocker", "Minor"…) as a level. Order matters: "highest" before "high", "lowest" before "low". */
export function priorityLevel(name: string | null): Priority | null {
  const p = (name ?? "").toLowerCase();
  if (/p0|highest|blocker|critical|immediate|urgent/.test(p)) return "highest";
  if (/p1|high/.test(p)) return "high";
  if (/p2|medium|normal/.test(p)) return "medium";
  if (/p4|lowest|trivial/.test(p)) return "lowest";
  if (/p3|low|minor/.test(p)) return "low";
  return null;
}

interface Filterable {
  key: string;
  summary: string;
  status: string;
  type: string;
  epic: { key: string; summary: string } | null;
  initiative: { summary: string } | null;
}

export interface TicketFilter {
  statuses: ReadonlySet<string>;
  types: ReadonlySet<string>;
  query: string;
}

/** Status chips OR together, type chips OR together, the two AND, and the search narrows further. */
export function matchesFilter(t: Filterable, f: TicketFilter): boolean {
  if (f.statuses.size > 0 && !f.statuses.has(t.status)) return false;
  if (f.types.size > 0 && !f.types.has(t.type)) return false;
  const q = f.query.trim().toLowerCase();
  return !q || [t.key, t.summary, t.status, t.epic?.key, t.epic?.summary, t.initiative?.summary].some((s) => s?.toLowerCase().includes(q));
}

/** Compact age for rows: 5m, 3h, 36d, then "Apr 18" this year or "Apr 2025" before. */
export function age(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days}d`;
  const d = new Date(at);
  return d.toLocaleDateString("en-US", d.getFullYear() === new Date(now).getFullYear() ? { month: "short", day: "numeric" } : { month: "short", year: "numeric" });
}

// ---------- how far along a ticket is ----------

export type Stage = "todo" | "doing" | "checking" | "stuck" | "done";
/**
 * Jira only says to do, in progress or done, and some workflows file "Ready for QA" under to do. So the
 * status name decides between being worked on, being checked and stuck.
 */
export function stageOf(status: string, category: string): Stage {
  if (category === "done") return "done";
  if (/\bblock|on hold|imped/i.test(status)) return "stuck";
  if (/review|\bqa\b|\btest|\buat\b|verif|approv|releas|deploy|staging|merge/i.test(status)) return "checking";
  if (category !== "indeterminate") return "todo";
  return /wait|pending|paused/i.test(status) ? "stuck" : "doing";
}
/** The order a list reads in: worked on, being checked, stuck, to do, done. */
export const RANK: Record<Stage, number> = { doing: 0, checking: 1, stuck: 2, todo: 3, done: 4 };

// ---------- status changes made here ----------

/** ms until Jira's search has surely caught up with a status change. */
export const SEARCH_LAG = 6000;
export interface Move {
  key: string;
  status: string;
  category: string;
  /** When, in ms. */
  at: number;
}
/**
 * Your own status changes, oldest first, laid over a list that Jira's search read too early to know them. The ticket
 * goes to the top, where the next read puts it: lists are sorted by last change. A move between open and done is left
 * to that read, because the ticket is about to leave the list.
 */
export function withMoves(items: Ticket[], moves: Move[], fetchedAt: string): Ticket[] {
  const read = Date.parse(fetchedAt);
  return moves.reduce((list, m) => {
    const t = list.find((x) => x.key === m.key);
    if (!t || read > m.at + SEARCH_LAG || (t.category === "done") !== (m.category === "done")) return list;
    return [{ ...t, status: m.status, category: m.category, updated: new Date(m.at).toISOString() }, ...list.filter((x) => x !== t)];
  }, items);
}

// ---------- groups as data, so the keyboard walks them in the order they show ----------

export interface GroupRow {
  ticket: Ticket;
  depth: number;
  /** The one parent worth naming on the row, when the group does not already say it. */
  parent?: IssueNode | null;
  via?: boolean;
}
/** What a group's heading shows; app.tsx draws it. */
export type GroupHead =
  | { kind: "status"; status: string; stage: Stage }
  | { kind: "node"; node: IssueNode; initiative?: IssueNode | null }
  | { kind: "board"; name: string; url: string }
  | { kind: "label"; text: string };
export interface Group {
  id: string;
  head: GroupHead;
  count: number;
  rows?: GroupRow[];
  groups?: Group[];
}
/** Hierarchy lanes, like a Jira board's swimlanes: initiatives (with their epics inside) or epics alone. */
export type HierarchyBy = "initiative" | "epic";

/** Order a group's tickets so each subtask follows its parent when both are present. */
export function nestSubtasks(items: Ticket[]): { ticket: Ticket; depth: number }[] {
  const keys = new Set(items.map((t) => t.key));
  const children = new Map<string, Ticket[]>();
  for (const t of items) {
    const parent = t.ancestors[0];
    if (t.level === -1 && parent && keys.has(parent.key)) children.set(parent.key, [...(children.get(parent.key) ?? []), t]);
  }
  const nested = new Set([...children.values()].flat().map((t) => t.key));
  return items
    .filter((t) => !nested.has(t.key))
    .flatMap((t) => [{ ticket: t, depth: 0 }, ...(children.get(t.key) ?? []).map((c) => ({ ticket: c, depth: 1 }))]);
}

/** A subtask names its task, a task its epic, an epic its initiative. */
const parentOf = (t: Ticket): IssueNode | null =>
  t.level === -1 ? (t.ancestors[0] ?? null) : t.level === 0 ? t.epic : t.initiative && t.initiative.key !== t.key ? t.initiative : null;

/** Rows with their parent named, subtasks nested under parents listed in the same group. */
const parentRows = (items: Ticket[]): GroupRow[] => nestSubtasks(items).map(({ ticket, depth }) => ({ ticket, depth, parent: depth === 0 ? parentOf(ticket) : null }));

export function byStatus(items: Ticket[]): Group[] {
  const groups = new Map<string, Ticket[]>();
  for (const t of items) groups.set(t.status, [...(groups.get(t.status) ?? []), t]);
  return [...groups.entries()]
    .map(([status, g]) => ({ status, g, stage: stageOf(status, g[0].category) }))
    .sort((a, b) => RANK[a.stage] - RANK[b.stage])
    .map(({ status, g, stage }): Group => ({ id: `status:${status}`, head: { kind: "status", status, stage }, count: g.length, rows: parentRows(g) }));
}

const lastIfEmpty = <T,>(entries: [string, T][]) => [...entries.filter(([k]) => k !== ""), ...entries.filter(([k]) => k === "")];

/** Initiative → epic → tickets, or one lane per epic, from each ticket's parent chain. */
export function byHierarchy(items: Ticket[], lanes: HierarchyBy): Group[] {
  // The epic is the group, so a row names a parent only when it is a subtask whose task isn't listed.
  const rows = (list: Ticket[]): GroupRow[] =>
    nestSubtasks(list).map(({ ticket, depth }) => ({ ticket, depth, parent: depth === 0 && ticket.level === -1 ? (ticket.ancestors[0] ?? null) : null }));
  const epicGroup = (id: string, node: IssueNode | null, list: Ticket[], emptyLabel: string, initiative?: IssueNode | null): Group => ({
    id,
    head: node ? { kind: "node", node, initiative } : { kind: "label", text: emptyLabel },
    count: list.length,
    rows: rows(list),
  });
  type Lane = { node: IssueNode | null; items: Ticket[] };
  if (lanes === "epic") {
    // One lane per epic; its initiative rides along in the heading.
    const epics = new Map<string, Lane & { initiative: IssueNode | null }>();
    for (const t of items) {
      const ek = t.epic?.key ?? "";
      const e = epics.get(ek) ?? { node: t.epic, items: [], initiative: t.initiative };
      e.items.push(t);
      epics.set(ek, e);
    }
    return lastIfEmpty([...epics]).map(([ek, e]) => epicGroup(`epic:${ek}`, e.node, e.items, "No epic", e.initiative));
  }
  const initiatives = new Map<string, { node: IssueNode | null; epics: Map<string, Lane> }>();
  for (const t of items) {
    const ik = t.initiative?.key ?? "";
    const ek = t.epic?.key ?? "";
    const i = initiatives.get(ik) ?? { node: t.initiative, epics: new Map<string, Lane>() };
    const e = i.epics.get(ek) ?? { node: t.epic, items: [] };
    e.items.push(t);
    i.epics.set(ek, e);
    initiatives.set(ik, i);
  }
  return lastIfEmpty([...initiatives]).flatMap(([ik, i]): Group[] => {
    const epics = lastIfEmpty([...i.epics]);
    if (!i.node) return epics.map(([ek, e]) => epicGroup(`epic:${ek}`, e.node, e.items, "No epic or initiative"));
    return [
      {
        id: `initiative:${ik}`,
        head: { kind: "node", node: i.node },
        count: epics.reduce((n, [, e]) => n + e.items.length, 0),
        groups: epics.map(([ek, e]) => epicGroup(`initiative:${ik}/epic:${ek}`, e.node, e.items, "Not in an epic")),
      },
    ];
  });
}

/**
 * Boards that list each ticket. A ticket no board lists directly takes the boards of its nearest
 * ancestor that is on one (a subtask via its task, a task via its epic), labelled "via …".
 */
export function byBoard(items: Ticket[], data: { boards: { id: number; name: string; url: string; keys: string[] }[] }): Group[] {
  const boardsOf = new Map<string, number[]>();
  for (const b of data.boards) for (const k of b.keys) boardsOf.set(k, [...(boardsOf.get(k) ?? []), b.id]);
  const entries = new Map<number, GroupRow[]>();
  const none: Ticket[] = [];
  for (const t of items) {
    let boards = boardsOf.get(t.key) ?? [];
    let via: IssueNode | undefined;
    if (boards.length === 0) {
      via = t.ancestors.find((a) => (boardsOf.get(a.key) ?? []).length > 0);
      boards = via ? boardsOf.get(via.key)! : [];
    }
    if (boards.length === 0) none.push(t);
    for (const id of boards) entries.set(id, [...(entries.get(id) ?? []), via ? { ticket: t, depth: 0, parent: via, via: true } : { ticket: t, depth: 0, parent: parentOf(t) }]);
  }
  const groups: Group[] = data.boards
    .filter((b) => entries.has(b.id))
    .sort((a, b) => entries.get(b.id)!.length - entries.get(a.id)!.length)
    .map((b) => ({ id: `board:${b.id}`, head: { kind: "board", name: b.name, url: b.url }, count: entries.get(b.id)!.length, rows: entries.get(b.id)! }));
  if (none.length > 0) {
    groups.push({ id: "board:none", head: { kind: "label", text: "Not on any board (nor any parent)" }, count: none.length, rows: parentRows(none) });
  }
  return groups;
}

export const allIds = (groups: Group[]): string[] => groups.flatMap((g) => [g.id, ...allIds(g.groups ?? [])]);
export const visibleKeys = (groups: Group[], collapsed: ReadonlySet<string>): string[] =>
  groups.flatMap((g) => (collapsed.has(g.id) ? [] : [...(g.rows ?? []).map((r) => r.ticket.key), ...visibleKeys(g.groups ?? [], collapsed)]));

// ---------- reading a ticket ----------

/** Markdown as one line of plain words, for titles and previews. */
const words = (md: string): string =>
  md
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<(https?:[^>]*)>/g, "$1")
    .replace(/\*\*|\*|`/g, "")
    .replace(/\\([^\w\s])/g, "$1")
    .trim();

/** What a closed chapter says about itself: how its text starts. */
function preview(body: string): string {
  const first = body.split("\n").find((l) => l.trim() !== "")?.trim() ?? "";
  if (first.startsWith("|")) return "A table";
  if (/^(```|~~~)/.test(first)) return "A piece of code";
  return words(first.replace(/^(#{1,6}|>|[-*+]|\d+[.)])\s+/, "").replace(/^\[[ x]\]\s+/i, ""));
}

export interface Chapter {
  title: string;
  body: string;
  preview: string;
}

/**
 * A long description split at its own headings: "## Problem", or "**Problem**" alone on a line when it has no real ones.
 * Null when it is short or has fewer than three, so it reads better whole.
 */
export function chapters(markdown: string): { intro: string; list: Chapter[] } | null {
  if (markdown.length < 1500) return null;
  const lines = markdown.split("\n");
  const heads: { at: number; level: number; title: string }[] = [];
  let fence = "";
  lines.forEach((line, at) => {
    const mark = /^\s*(```|~~~)/.exec(line)?.[1];
    if (mark && (!fence || fence === mark)) fence = fence ? "" : mark;
    if (mark || fence) return;
    const hash = /^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
    if (hash) heads.push({ at, level: hash[1].length, title: words(hash[2]) });
    const bold = /^\*\*([^*]+)\*\*:?\s*$/.exec(line);
    if (bold && (at === 0 || lines[at - 1].trim() === "")) heads.push({ at, level: 7, title: words(bold[1]).replace(/:$/, "") });
  });
  // The shallowest level used more than once is the one that carries the structure; a lone title above it still starts a chapter.
  const level = [1, 2, 3, 4, 5, 6, 7].find((l) => heads.filter((h) => h.level === l).length > 1);
  const cuts = heads.filter((h) => level !== undefined && h.level <= level);
  if (cuts.length < 3) return null;
  const list = cuts.map((h, i) => {
    const text = lines.slice(h.at + 1, cuts[i + 1]?.at).join("\n").trim();
    const body = text.replace(/(^|\n\s*\n) *(-{3,}|\*{3,}|_{3,})$/, ""); // a rule before the next heading: the page draws its own
    return { title: h.title, body, preview: preview(body) };
  });
  return { intro: lines.slice(0, cuts[0].at).join("\n").trim(), list };
}

/** Pull requests and other tickets a ticket's texts talk about, each once. Its own family is on the page already. */
export function mentions(
  t: { key: string; url: string; ancestors: { key: string }[]; children: { key: string }[] },
  texts: string[],
): { prs: { url: string; label: string }[]; keys: string[] } {
  const text = texts.join("\n");
  const prs = new Map<string, string>();
  for (const [url, , repo, n] of text.matchAll(/https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/g)) prs.set(url, `${repo} #${n}`);
  const known = new Set([t.key, ...t.ancestors.map((a) => a.key), ...t.children.map((c) => c.key)]);
  const linked = [...text.matchAll(/(https:\/\/[^\s/]+)\/browse\/([A-Z][A-Z0-9_]*-\d+)/g)].filter((m) => t.url.startsWith(`${m[1]}/`)).map((m) => m[2]);
  // Without a link only this project's own keys count: "UTF-8" and "SHA-256" look like tickets too.
  const bare = text.match(new RegExp(`\\b${t.key.replace(/\d+$/, "")}\\d+\\b`, "g")) ?? [];
  return { prs: [...prs].map(([url, label]) => ({ url, label })), keys: [...new Set([...linked, ...bare])].filter((k) => !known.has(k)) };
}

interface Said {
  author: string;
  created: string;
  body: string;
}
interface Moved {
  by: string;
  at: string;
  from: string;
  to: string;
}
export type Event = { kind: "comment"; comment: Said } | { kind: "moves"; by: string[]; at: string; path: string[] };

/** Comments and status moves as one story, oldest first. Moves with no comment between them are one step. */
export function story(comments: Said[], moves: Moved[]): Event[] {
  const all = [
    ...comments.map((comment) => ({ at: comment.created, comment, move: null })),
    ...moves.map((move) => ({ at: move.at, comment: null, move })).reverse(),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const out: Event[] = [];
  for (const { comment, move } of all) {
    const last = out[out.length - 1];
    if (comment) out.push({ kind: "comment", comment });
    else if (last?.kind === "moves") {
      last.path.push(move.to);
      last.at = move.at;
      if (!last.by.includes(move.by)) last.by.push(move.by);
    } else out.push({ kind: "moves", by: [move.by], at: move.at, path: [move.from, move.to] });
  }
  return out;
}
