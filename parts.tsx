// Presentational pieces shared by the list (app.tsx) and the ticket (detail.tsx). What each value means: MASTER.md.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode, Ref } from "react";
import { UrlLink, useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server";
import type { IssueNode, Ticket, Transition, User } from "./jira";
import { age, priorityLevel, stageOf, type Priority, type Stage } from "./filters";

export { age };
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type Rpc = ReturnType<typeof useRpc<typeof rpcContract>>;
export type Open = (key: string) => void;
/** Something about a ticket changed in Jira; `moved` when it was its status. */
export type OnChanged = (moved?: { key: string; status: string; category: string }) => void;

export const message = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// ---------- motion: 120ms and 200ms, 300ms for things that travel, one curve ----------

export const EASE = "cubic-bezier(0.2, 0, 0, 1)";
/** A 200ms fade in. Slides are added with motion-safe: so reduced motion keeps the fade only. */
export const ENTER = "animate-in fade-in-0 duration-200 ease-[cubic-bezier(0.2,0,0,1)]";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The nth thing of a list to arrive waits 25ms per place, never more than 250ms. */
export const arrive = (n: number): CSSProperties => ({ animationDelay: `${Math.min(n, 10) * 25}ms`, animationFillMode: "backwards" });

const GLIDE = "glide";
/**
 * Elements marked `data-glide="<id>"` travel to their new place when `moment` changes, instead of jumping there.
 * Any other re-render (a search, a ticket opening beside the list) only records where they are.
 */
export function useGlide<T extends HTMLElement>(moment: string) {
  const ref = useRef<T>(null);
  const last = useRef({ moment, places: new Map<string, number>() });
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-glide]"));
    for (const el of items) for (const a of el.getAnimations()) if (a.id === GLIDE) a.cancel();
    const from = root.getBoundingClientRect().top;
    const places = new Map<string, number>();
    // A ticket on two boards has two rows, and no telling which went where: those stay put.
    for (const el of items) places.set(el.dataset.glide!, places.has(el.dataset.glide!) ? NaN : el.getBoundingClientRect().top - from);
    const before = last.current;
    last.current = { moment, places };
    if (before.moment === moment || reducedMotion()) return;
    for (const el of items) {
      const dy = (before.places.get(el.dataset.glide!) ?? NaN) - places.get(el.dataset.glide!)!;
      if (Math.abs(dy) >= 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { id: GLIDE, duration: 300, easing: EASE });
    }
  });
  return ref;
}

/** Menus open right now; Escape closes those before it closes the ticket. */
export const overlays = { open: 0 };

/** While `open`, count as an open overlay and close on Escape. */
function useOverlay(open: boolean, setOpen: (open: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    overlays.open += 1;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", esc);
    return () => {
      overlays.open -= 1;
      document.removeEventListener("keydown", esc);
    };
  }, [open, setOpen]);
}

// ---------- colour vocabulary. Full class strings only: Tailwind finds classes by scanning source text. ----------

/** How far along a ticket is: its colour, and how much of the ring is filled (of 100). */
export const STAGE: Record<Stage, { ring: string; pill: string; fill: number }> = {
  todo: { ring: "text-slate-500 dark:text-slate-400", pill: "bg-slate-500/15 text-slate-700 dark:text-slate-300", fill: 0 },
  doing: { ring: "text-sky-600 dark:text-sky-400", pill: "bg-sky-500/15 text-sky-800 dark:text-sky-200", fill: 50 },
  checking: { ring: "text-sky-600 dark:text-sky-400", pill: "bg-sky-500/15 text-sky-800 dark:text-sky-200", fill: 75 },
  stuck: { ring: "text-amber-700 dark:text-amber-400", pill: "bg-amber-500/15 text-amber-800 dark:text-amber-200", fill: 0 },
  done: { ring: "text-emerald-700 dark:text-emerald-400", pill: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200", fill: 0 },
};

export const TYPES = {
  initiative: { icon: "Star", chip: "bg-amber-500/15 text-amber-700 dark:text-amber-300", text: "text-amber-700 dark:text-amber-400" },
  epic: { icon: "Layers", chip: "bg-violet-500/15 text-violet-700 dark:text-violet-300", text: "text-violet-600 dark:text-violet-400" },
  story: { icon: "AlignLeft", chip: "bg-green-500/15 text-green-700 dark:text-green-300", text: "text-green-700 dark:text-green-400" },
  task: { icon: "Check", chip: "bg-blue-500/15 text-blue-700 dark:text-blue-300", text: "text-blue-600 dark:text-blue-400" },
  bug: { icon: "Bug", chip: "bg-red-500/15 text-red-700 dark:text-red-300", text: "text-red-600 dark:text-red-400" },
  security: { icon: "SecurityCheck", chip: "bg-rose-500/15 text-rose-700 dark:text-rose-300", text: "text-rose-600 dark:text-rose-400" },
  subtask: { icon: "ChildThread", chip: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300", text: "text-cyan-600 dark:text-cyan-400" },
};
export const BOARD_TEXT = "text-teal-600 dark:text-teal-400";

/** Issue type → colour and glyph: by name first (Bug, Story…), then by hierarchy level. */
export function typeOf(type: string, level: number) {
  const name = type.toLowerCase();
  if (level >= 2 || name.includes("initiative")) return TYPES.initiative;
  if (level === 1 || name.includes("epic")) return TYPES.epic;
  if (level === -1 || name.includes("sub")) return TYPES.subtask;
  if (name.includes("security") || name.includes("vulnerab")) return TYPES.security;
  if (name.includes("bug") || name.includes("incident")) return TYPES.bug;
  if (name.includes("story")) return TYPES.story;
  return TYPES.task;
}

// Only the highest gets a tinted tag (6px corners, unlike the round status pill); the rest are coloured text.
const PRIO: Record<Priority, { path: string; tone: string; glyph: string }> = {
  highest: { path: "M3 6.5l3-3 3 3M3 9.5l3-3 3 3", tone: "rounded-md bg-red-500/15 px-1.5 py-0.5 text-red-700 dark:text-red-300", glyph: "text-red-600 dark:text-red-400" },
  high: { path: "M3 7.5l3-3 3 3", tone: "text-orange-800 dark:text-orange-400", glyph: "text-orange-600 dark:text-orange-400" },
  medium: { path: "M3 4.5h6M3 7.5h6", tone: "text-muted-foreground", glyph: "text-muted-foreground" },
  low: { path: "M3 4.5l3 3 3-3", tone: "text-sky-700 dark:text-sky-400", glyph: "text-sky-700 dark:text-sky-400" },
  lowest: { path: "M3 2.5l3 3 3-3M3 5.5l3 3 3-3", tone: "text-slate-600 dark:text-slate-400", glyph: "text-slate-600 dark:text-slate-400" },
};

// ---------- small pieces ----------

/** How far along, as a ring: empty (to do), half (worked on), three quarters (being checked), a pause (stuck), a check (done). */
export function Ring({ stage, className }: { stage: Stage; className?: string }) {
  const done = stage === "done";
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn("size-3.5 shrink-0 motion-safe:[&_*]:transition-[stroke-dasharray,stroke-dashoffset,fill-opacity] [&_*]:duration-300 [&_*]:ease-[cubic-bezier(0.2,0,0,1)]", STAGE[stage].ring, className)}
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <circle cx="8" cy="8" r="6.25" strokeWidth="1.5" fill="currentColor" fillOpacity={done ? 1 : 0} />
      <circle cx="8" cy="8" r="2.1" strokeWidth="4.2" pathLength="100" strokeDasharray={`${STAGE[stage].fill} 100`} transform="rotate(-90 8 8)" />
      {stage === "stuck" ? <path d="M6.4 5.8v4.4M9.6 5.8v4.4" strokeWidth="1.6" strokeLinecap="round" /> : null}
      <path d="M5.3 8.2l1.8 1.8 3.6-3.8" className="stroke-background" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1 2" strokeDashoffset={done ? 0 : 1.3} />
    </svg>
  );
}

/** A person as their initials. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1]![0] : (words[0]?.[1] ?? ""));
  return (
    <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold uppercase text-muted-foreground", className)}>
      {initials}
    </span>
  );
}

/** Priority as a coloured chevron and label; `glyph` drops the label (for icons). */
export function PriorityMark({ priority, glyph = false }: { priority: string | null; glyph?: boolean }) {
  const p = priorityLevel(priority);
  if (!p || !priority) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 font-medium", glyph ? PRIO[p].glyph : PRIO[p].tone)}>
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
        <path d={PRIO[p].path} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {glyph ? <span className="sr-only">{priority}</span> : priority.replace(/^(P\d)\s*-\s*/i, "$1 · ")}
    </span>
  );
}

export function TypeChip({ type, level, size = "md" }: { type: string; level: number; size?: "sm" | "md" }) {
  const t = typeOf(type, level);
  return (
    <span title={type} className={cn("grid shrink-0 place-items-center rounded-lg", t.chip, size === "md" ? "size-7" : "size-6")}>
      <Icon name={t.icon} className="size-3.5" aria-hidden />
      <span className="sr-only">{type}</span>
    </span>
  );
}

/** A parent in a chain, as a soft chip: its type glyph in colour, key, summary. Opens it. */
export function Crumb({ node, onOpen }: { node: IssueNode; onOpen: Open }) {
  const t = typeOf(node.type, node.level);
  return (
    <button
      type="button"
      onClick={() => onOpen(node.key)}
      title={`${node.type} · ${node.status}`}
      className="pointer-events-auto relative inline-flex min-w-0 max-w-[16rem] cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @4xl:max-w-[24rem]"
    >
      <Icon name={t.icon} className={cn("size-3 shrink-0", t.text)} aria-hidden />
      <span className="shrink-0 font-mono">{node.key}</span>
      <span className="truncate">{node.summary}</span>
    </button>
  );
}

/** Where a ticket sits: initiative › epic › parent (nearest last). */
export function Lineage({ nodes, onOpen }: { nodes: IssueNode[]; onOpen: Open }) {
  return (
    <>
      {[...nodes].reverse().map((n, i) => (
        <span key={n.key} className="inline-flex min-w-0 max-w-full items-center">
          {i > 0 ? <Icon name="ChevronRight" className="size-3 shrink-0 opacity-40" aria-hidden /> : null}
          <Crumb node={n} onOpen={onOpen} />
        </span>
      ))}
    </>
  );
}

/** A group header's title when the group is an issue (initiative or epic): opens it. */
export function NodeTitle({ node, onOpen }: { node: IssueNode; onOpen: Open }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(node.key)}
      title={`Open ${node.key} (${node.status})`}
      className="relative inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-md text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TypeChip type={node.type} level={node.level} size="sm" />
      <span className="shrink-0 font-mono text-xs font-normal text-muted-foreground">{node.key}</span>
      <span className="truncate">{node.summary}</span>
      <Ring stage={stageOf(node.status, node.category)} />
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{children}</kbd>;
}

export interface SegOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  count?: number;
}

/** Neutral segmented control: the selection is bb's background and slides to the option you pick. */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: SegOption<T>[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; width: number } | null>(null);
  // Measured again when any option changes size: a count that loads moves the ones after it.
  useLayoutEffect(() => {
    const measure = () => {
      const on = box.current?.querySelector<HTMLElement>("[aria-selected=true]");
      if (on) setAt((p) => (p?.left === on.offsetLeft && p.width === on.offsetWidth ? p : { left: on.offsetLeft, width: on.offsetWidth }));
    };
    measure();
    const sizes = new ResizeObserver(measure);
    box.current?.querySelectorAll("[role=tab]").forEach((tab) => sizes.observe(tab));
    return () => sizes.disconnect();
  }, [value]);
  return (
    <div ref={box} role="tablist" aria-label={label} className="relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-muted/70 p-1">
      {at ? (
        <span
          aria-hidden
          style={{ width: at.width, transform: `translateX(${at.left}px)` }}
          className="absolute inset-y-1 left-0 rounded-full bg-background shadow-sm duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-safe:transition-[transform,width]"
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === o.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          {o.label}
          {o.count !== undefined ? <span className="text-xs tabular-nums text-muted-foreground">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <Icon name="AlertTriangle" className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">{children}</div>;
}

/** Loading placeholders, the shape of ticket rows. */
export function Tiles({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy role="status" aria-label="Loading" className="space-y-6 px-4 py-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ animationDelay: `${i * 120}ms` }} className="flex animate-pulse gap-3 motion-reduce:animate-none">
          <span className="size-[18px] shrink-0 rounded-full bg-muted" />
          <span className="flex-1 space-y-2.5">
            <span className={cn("block h-4 rounded-full bg-muted", i % 2 ? "w-1/2" : "w-3/4")} />
            <span className="block h-3 w-1/4 rounded-full bg-muted/60" />
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------- menus and filters ----------

/** A small popover menu: opens toward the side with room, closes on Escape or a click outside. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOverlay(open, setOpen);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const toggle = (e: ReactMouseEvent<HTMLElement>) => {
    // Open toward the side with room, so the menu never pushes the pane sideways.
    const pane = ref.current?.closest('[class~="@container"]')?.getBoundingClientRect();
    setAlignRight(pane !== undefined && e.currentTarget.getBoundingClientRect().left + 256 > pane.right);
    setOpen(!open);
  };
  const panelClass = cn(
    "absolute top-full z-20 mt-2 w-64 space-y-0.5 rounded-2xl border border-border/70 bg-card p-1.5 shadow-lg shadow-black/10 motion-safe:slide-in-from-top-1",
    alignRight ? "right-0" : "left-0",
    ENTER,
  );
  return { open, setOpen, ref, toggle, panelClass };
}

/** A quiet chip: plain text until it is on, then the colour of what it stands for. */
export const quietChip = (on: boolean, onClass?: string) =>
  cn(
    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-sm transition-colors duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on ? cn("font-medium", onClass ?? "bg-muted text-foreground") : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );

export const menuItemClass =
  "flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-[120ms] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function MenuCheck({ on }: { on: boolean }) {
  return (
    <span className={cn("grid size-4 shrink-0 place-items-center rounded-md border", on ? "border-transparent bg-foreground text-background" : "border-border")}>
      {on ? <Icon name="Check" className="size-3" aria-hidden /> : null}
    </span>
  );
}

export interface FilterOption {
  id: string;
  label: string;
  icon: ReactNode;
  count: number;
}

/** The set with `id` switched on or off. */
const toggled = (selected: ReadonlySet<string>, id: string) => {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
};

interface FilterProps {
  options: FilterOption[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}

/** A set of filters behind one quiet menu button. */
export function FilterMenu({ label, options, selected, onChange }: FilterProps & { label: string }) {
  const menu = useMenu();
  if (options.length < 2) return null; // a single option leaves nothing to filter
  const on = options.filter((o) => selected.has(o.id)).length;
  return (
    <div ref={menu.ref} className="relative">
      <button type="button" aria-expanded={menu.open} aria-haspopup="menu" onClick={menu.toggle} className={quietChip(on > 0)}>
        {label}
        {on > 0 ? <span className="tabular-nums">· {on}</span> : null}
        <Icon name="ChevronDown" className={cn("size-3.5 transition-transform duration-[120ms] motion-reduce:transition-none", menu.open && "rotate-180")} aria-hidden />
      </button>
      {menu.open ? (
        <div role="menu" className={menu.panelClass}>
          {options.map((o) => (
            <button key={o.id} type="button" role="menuitemcheckbox" aria-checked={selected.has(o.id)} onClick={() => onChange(toggled(selected, o.id))} className={menuItemClass}>
              <MenuCheck on={selected.has(o.id)} />
              {o.icon}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{o.count}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Every status in workflow order, each as wide as its share of the tickets. Click one or more to filter. */
export function StatusBar({ options, selected, onChange }: { options: (FilterOption & { stage: Stage })[] } & Omit<FilterProps, "options">) {
  if (options.length < 2) return null;
  return (
    <div role="group" aria-label="Filter by status" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
      {options.map((o) => {
        const on = selected.has(o.id);
        const dim = selected.size > 0 && !on;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            title={`${o.label}: ${o.count}`}
            onClick={() => onChange(toggled(selected, o.id))}
            style={{ flexGrow: o.count }}
            className="group/bar min-w-28 basis-0 cursor-pointer rounded-lg py-1.5 text-left duration-300 ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-safe:transition-[flex-grow]"
          >
            <span className={cn("flex min-w-0 items-baseline gap-1.5 px-0.5 text-sm transition-colors duration-[120ms]", on ? "font-medium text-foreground" : "text-muted-foreground group-hover/bar:text-foreground")}>
              <span className="truncate first-letter:uppercase">{o.label}</span>
              <span className="shrink-0 text-xs tabular-nums">{o.count}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "mt-2 block h-1 rounded-full bg-current transition-[opacity,scale] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] motion-safe:group-hover/bar:scale-y-150",
                STAGE[o.stage].ring,
                on ? "scale-y-150" : dim ? "opacity-25 group-hover/bar:opacity-60" : "opacity-70 group-hover/bar:opacity-100",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

// ---------- status change ----------

function MenuPanel({ transitions, error, url, busy, onPick }: { transitions: Transition[] | null; error: string | null; url: string; busy: boolean; onPick: (t: Transition) => void }) {
  return (
    <div role="group" aria-label="Move to" className={cn("flex flex-wrap items-center gap-1.5 motion-safe:slide-in-from-top-1", ENTER)}>
      {error ? (
        <span className="px-1 text-xs text-destructive">
          {error}{" "}
          <UrlLink href={url} className="font-medium underline">
            Open in Jira
          </UrlLink>
        </span>
      ) : transitions === null ? (
        <span className="px-1 text-xs text-muted-foreground">Loading statuses…</span>
      ) : transitions.length === 0 ? (
        <span className="px-1 text-xs text-muted-foreground">No status changes available.</span>
      ) : (
        <>
          <span className="mr-1 text-xs text-muted-foreground">Move to</span>
          {transitions.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={busy}
              onClick={() => onPick(t)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium transition-colors duration-[120ms] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/80 disabled:pointer-events-none disabled:opacity-50"
            >
              <Ring stage={stageOf(t.to, t.category)} />
              {t.name === t.to ? t.to : `${t.name} → ${t.to}`}
            </button>
          ))}
        </>
      )}
    </div>
  );
}

function StatusPill({
  stage,
  label,
  open,
  busy,
  compact,
  onClick,
  onHover,
  pillRef,
}: {
  stage: Stage;
  label: string;
  open: boolean;
  busy: boolean;
  /** The ring alone, at the start of a row. */
  compact: boolean;
  onClick: () => void;
  onHover: () => void;
  pillRef: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={pillRef}
      type="button"
      onClick={onClick}
      onPointerEnter={onHover}
      onFocus={onHover}
      aria-expanded={open}
      aria-label={`Status: ${label}. Change status`}
      title={compact ? `${label}. Click to move it.` : undefined}
      className={cn(
        "group/pill pointer-events-auto relative cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact
          ? "-m-2 grid size-[34px] shrink-0 place-items-center transition-colors duration-[120ms] hover:bg-foreground/10"
          : cn("inline-flex min-w-0 max-w-full items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-medium transition-shadow duration-[120ms] hover:shadow-sm", STAGE[stage].pill),
        busy && "motion-safe:animate-pulse",
      )}
    >
      <Ring stage={stage} className={compact ? "size-[18px] transition-transform duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] motion-safe:group-hover/pill:scale-110" : undefined} />
      {compact ? null : (
        <>
          <span className="truncate first-letter:uppercase">{busy ? "Moving…" : label}</span>
          <Icon name="ChevronDown" className={cn("size-3 shrink-0 transition-transform duration-[120ms] motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
        </>
      )}
    </button>
  );
}

/**
 * A ticket's status pill and, once clicked, the transitions its workflow allows. Returns the parts separately so
 * callers can place the panel under the whole row; `stage` and `status` follow the move at once, before the ticket is re-read.
 */
export function useStatusChanger(rpc: Rpc, ticket: Pick<Ticket, "key" | "status" | "category" | "url">, onChanged: OnChanged, compact = false) {
  const [transitions, setTransitions] = useState<Transition[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The status just moved to, shown until the refreshed ticket arrives (the reload takes a second or two).
  const [moved, setMoved] = useState<{ status: string; category: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const pillRef = useRef<HTMLButtonElement>(null);
  useEffect(() => setMoved(null), [ticket.status]);
  useOverlay(open, setOpen); // Escape closes the open menu before anything else

  // Started on hover/focus too, so the list is usually there by the time the pill is clicked.
  const prefetch = () => {
    if (transitions !== null || loading) return;
    setLoading(true);
    rpc
      .call("transitions_list", { key: ticket.key })
      .then((r) => setTransitions(r.transitions), (c: unknown) => setError(message(c)))
      .finally(() => setLoading(false));
  };
  const toggle = () => {
    setOpen(!open);
    setError(null);
    if (!open) prefetch();
  };
  const apply = (t: Transition) => {
    setBusy(true);
    setError(null);
    rpc
      .call("transition_apply", { key: ticket.key, id: t.id })
      .then(() => {
        setOpen(false);
        setMoved({ status: t.to, category: t.category });
        setTransitions(null); // the next status has different transitions
        if (!reducedMotion()) pillRef.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 200, easing: EASE });
        onChanged({ key: ticket.key, status: t.to, category: t.category });
      }, (c: unknown) => setError(message(c)))
      .finally(() => setBusy(false));
  };

  const shown = moved ?? ticket;
  const stage = stageOf(shown.status, shown.category);
  const pill = <StatusPill pillRef={pillRef} stage={stage} label={shown.status} open={open} busy={busy} compact={compact} onHover={prefetch} onClick={toggle} />;
  const panel = open ? <MenuPanel transitions={transitions} error={error} url={ticket.url} busy={busy} onPick={apply} /> : null;
  return { pill, panel, stage, status: shown.status, busy };
}

// ---------- assignee change ----------

/**
 * The assignee as a button and, once clicked, a search over the people Jira lets you assign this issue to.
 * Returns the two parts separately, like useStatusChanger, so the panel can sit under the header.
 */
export function useAssigneeChanger(rpc: Rpc, ticket: Pick<Ticket, "key" | "url"> & { assignee: string | null }, onChanged: OnChanged) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The name just assigned ("" = unassigned), shown until the re-read ticket arrives.
  const [assigned, setAssigned] = useState<string | null>(null);
  useEffect(() => setAssigned(null), [ticket.assignee]);
  useOverlay(open, setOpen);

  useEffect(() => {
    if (!open) return;
    let live = true; // drops replies to an older query
    const timer = setTimeout(() => {
      rpc.call("assignees_search", { key: ticket.key, query }).then(
        (r) => {
          if (!live) return;
          setUsers(r.users);
          setError(null);
        },
        (c: unknown) => live && setError(message(c)),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [rpc, ticket.key, open, query]);

  const toggle = () => {
    setOpen(!open);
    setQuery("");
    setUsers(null);
    setError(null);
  };
  const assign = (user: User | null) => {
    setBusy(true);
    setError(null);
    rpc
      .call("assignee_set", { key: ticket.key, accountId: user?.accountId ?? null })
      .then(() => {
        setOpen(false);
        setAssigned(user?.name ?? "");
        onChanged();
      }, (c: unknown) => setError(message(c)))
      .finally(() => setBusy(false));
  };

  const shown = assigned === null ? ticket.assignee : assigned || null;
  const option = "flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm transition-colors duration-[120ms] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";
  const button = (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-label={`Assignee: ${shown ?? "Unassigned"}. Change assignee`}
      className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-sm transition-colors duration-[120ms] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {shown ? <Avatar name={shown} /> : <span aria-hidden className="size-6 shrink-0 rounded-full border border-dashed border-muted-foreground/60" />}
      <span className="truncate font-medium">{busy ? "Assigning…" : (shown ?? "Unassigned")}</span>
      <Icon name="ChevronDown" className={cn("size-3 shrink-0 text-muted-foreground transition-transform duration-[120ms] motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
    </button>
  );
  const panel = open ? (
    <div className={cn("max-w-md space-y-1 rounded-2xl border border-border/60 bg-card p-2 motion-safe:slide-in-from-top-1", ENTER)}>
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Assign to… (name or email)"
        aria-label="Search people to assign"
        maxLength={100}
        className="h-8 w-full rounded-full border border-border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
      {error ? (
        <p className="px-1 text-xs text-destructive">
          {error}{" "}
          <UrlLink href={ticket.url} className="font-medium underline">
            Open in Jira
          </UrlLink>
        </p>
      ) : null}
      <ul className="max-h-64 overflow-y-auto">
        {shown !== null ? (
          <li>
            <button type="button" disabled={busy} onClick={() => assign(null)} className={cn(option, "text-muted-foreground")}>
              Unassign
            </button>
          </li>
        ) : null}
        {users === null ? (
          error ? null : <li className="px-3 py-1.5 text-xs text-muted-foreground">Loading people…</li>
        ) : users.length === 0 ? (
          <li className="px-3 py-1.5 text-xs text-muted-foreground">No one assignable matches.</li>
        ) : (
          users.map((u) => (
            <li key={u.accountId}>
              <button type="button" disabled={busy} onClick={() => assign(u)} className={option}>
                <Avatar name={u.name} />
                <span className="truncate font-medium">{u.name}</span>
                {/* Names repeat across accounts; the email tells them apart. */}
                {u.email ? <span className="min-w-0 truncate text-xs text-muted-foreground">{u.email}</span> : null}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  ) : null;
  return { button, panel };
}

// ---------- a ticket row ----------

/** Rows name a priority only when it says something: medium is the usual one, so it stays on the ticket. */
function PriorityCue({ priority }: { priority: string | null }) {
  const level = priorityLevel(priority);
  if (!level || !priority || level === "medium") return null;
  if (level === "highest" || level === "high") return <PriorityMark priority={priority} />;
  return (
    <span title={priority}>
      <PriorityMark priority={priority} glyph />
    </span>
  );
}

/** The one parent worth naming on a row (an epic, a subtask's task), or the ancestor that put it on a board. */
function ParentLink({ node, via, onOpen }: { node: IssueNode; via: boolean; onOpen: Open }) {
  const t = typeOf(node.type, node.level);
  return (
    <button
      type="button"
      onClick={() => onOpen(node.key)}
      title={`${via ? "On this board through " : ""}${node.key} ${node.summary}`}
      className="pointer-events-auto relative -ml-1.5 inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 text-left transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {via ? <span className="shrink-0">via</span> : null}
      <Icon name={t.icon} className="size-3 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{node.summary}</span>
    </button>
  );
}

/**
 * One ticket: a ring you click to move it, the title in full (two lines at most), then one muted line with its key and
 * parent. On the right, only what stands out: an unusual priority and the age, which gives way to Open in Jira on hover.
 * The whole row opens the ticket. The same at every width.
 */
export function Row({
  ticket: t,
  rpc,
  onOpen,
  onChanged,
  depth = 0,
  parent = null,
  via = false,
  showStatus = true,
  selected = false,
  enter,
}: {
  ticket: Ticket;
  rpc: Rpc;
  onOpen: Open;
  onChanged: OnChanged;
  /** 1 for a subtask shown under its parent in the same list. */
  depth?: number;
  parent?: IssueNode | null;
  /** The parent is the ancestor that put this ticket on a board. */
  via?: boolean;
  /** Off where the heading already names the status. */
  showStatus?: boolean;
  selected?: boolean;
  /** Its place in a list that is arriving. */
  enter?: number;
}) {
  const { pill, panel, stage, status } = useStatusChanger(rpc, t, onChanged, true);
  const type = typeOf(t.type, t.level);
  const finished = stage === "done" && t.category !== "done"; // just now, until the list is read again
  return (
    <li data-key={t.key} data-glide={t.key} className={cn("relative rounded-xl", enter !== undefined && cn(ENTER, "motion-safe:slide-in-from-bottom-1"))} style={enter === undefined ? undefined : arrive(enter)}>
      <div
        className={cn(
          "group relative flex items-start gap-3.5 rounded-xl py-3 pr-4 transition-colors duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] hover:bg-muted/60",
          depth > 0 ? "pl-12" : "pl-4",
          selected && "bg-muted/60",
        )}
      >
        <span
          aria-hidden
          className={cn("absolute inset-y-3 left-0 w-[3px] rounded-full bg-primary transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none", selected ? "opacity-100" : "scale-y-0 opacity-0")}
        />
        <button
          type="button"
          onClick={() => onOpen(t.key)}
          aria-label={`Open ${t.key}: ${t.summary}`}
          className="absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />
        <span className="mt-px flex shrink-0">{pill}</span>
        <div className="pointer-events-none min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-medium leading-snug" title={t.summary}>
            {/* A line is drawn through a title you just finished. */}
            <span
              className={cn(
                "bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_58%] bg-no-repeat duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-safe:transition-[background-size,color]",
                finished ? "bg-[length:100%_1.5px] text-muted-foreground" : "bg-[length:0%_1.5px]",
              )}
            >
              {t.summary}
            </span>
          </p>
          <div className="mt-1.5 flex min-w-0 items-center gap-x-3 text-xs text-muted-foreground">
            <span className="inline-flex shrink-0 items-center gap-1.5" title={t.type}>
              <Icon name={type.icon} className={cn("size-3.5", type.text)} aria-hidden />
              <span className="sr-only">{t.type}</span>
              <span className="font-mono">{t.key}</span>
            </span>
            {showStatus ? <span className="inline-block shrink-0 first-letter:uppercase">{status}</span> : null}
            {parent ? <ParentLink node={parent} via={via} onOpen={onOpen} /> : null}
            <span className="shrink-0 @2xl/list:hidden">
              <PriorityCue priority={t.priority} />
            </span>
          </div>
        </div>
        <div className="pointer-events-none flex h-5 shrink-0 items-center gap-3 text-xs text-muted-foreground">
          <span className="hidden @2xl/list:inline">
            <PriorityCue priority={t.priority} />
          </span>
          <span className="grid w-9 items-center justify-items-end [&>*]:[grid-area:1/1]">
            <span className="whitespace-nowrap tabular-nums transition-opacity duration-[120ms] group-focus-within:opacity-0 group-hover:opacity-0" title={`Updated ${new Date(t.updated).toLocaleString()}`}>
              {age(t.updated)}
            </span>
            <UrlLink
              href={t.url}
              aria-label={`Open ${t.key} in Jira`}
              title="Open in Jira"
              className="pointer-events-auto relative -m-1.5 rounded-full p-1.5 opacity-0 transition-[opacity,background-color,color] duration-[120ms] hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-focus-within:opacity-100 group-hover:opacity-100"
            >
              <Icon name="ExternalLink" className="size-3.5" />
            </UrlLink>
          </span>
        </div>
      </div>
      {panel ? <div className={cn("pb-4 pr-4 pt-0.5", depth > 0 ? "pl-20" : "pl-12")}>{panel}</div> : null}
    </li>
  );
}

/** Rows in one quiet surface. Space parts them, not lines. */
export const ROWS = "rounded-2xl border border-border/60 bg-card p-1.5";

/** A group: a plain heading (it collapses the group) over its rows and/or nested groups. Colour lives in the heading's glyph. */
export function Section({
  id,
  header,
  count,
  nested = false,
  collapsed,
  onToggle,
  children,
}: {
  id: string;
  header: ReactNode;
  count: number;
  nested?: boolean;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className={cn("space-y-2", nested && "pl-4")}>
      <div data-glide={id} className={cn("group relative flex min-w-0 items-center gap-2.5 px-1.5 py-1", nested ? "text-[13px] font-medium" : "text-sm font-semibold")}>
        {/* The heading toggles the group; links in it sit above and still open their issue or board. */}
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand group" : "Collapse group"}
          onClick={onToggle}
          className="absolute inset-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span className="flex min-w-0 items-center gap-2.5">{header}</span>
        <span className="pointer-events-none shrink-0 font-normal tabular-nums text-muted-foreground">{count}</span>
        <Icon
          name="ChevronRight"
          className={cn(
            "pointer-events-none size-4 shrink-0 text-muted-foreground transition-[rotate,opacity] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
            collapsed ? "opacity-100" : "rotate-90 opacity-70 group-hover:opacity-100",
          )}
          aria-hidden
        />
      </div>
      {collapsed ? null : <div className={ENTER}>{children}</div>}
    </section>
  );
}
