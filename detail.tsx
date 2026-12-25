// One issue in full: where it sits in the hierarchy, facts, description, children and comments.
// Beside the list on wide panes, on its own page on narrow ones.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Markdown, UrlLink } from "@get-bb/plugin-sdk/app";
import type { TicketDetail } from "./jira";
import {
  Avatar,
  Lineage,
  PriorityMark,
  Problem,
  ROWS,
  Row,
  STAGE,
  Tiles,
  TypeChip,
  ago,
  message,
  useAssigneeChanger,
  useStatusChanger,
  type OnChanged,
  type Open,
  type Rpc,
} from "./parts";
import { RANK, nestSubtasks, stageOf, type Stage } from "./filters";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/** Details already read, so Previous / Next and coming back show at once while the fresh copy loads. */
export const detailCache = new Map<string, TicketDetail>();

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border/60 pt-6">
      <h3 className="flex items-baseline gap-2.5 text-sm font-semibold">
        {title}
        {aside !== undefined ? <span className="text-xs font-normal tabular-nums text-muted-foreground">{aside}</span> : null}
      </h3>
      {children}
    </section>
  );
}

/** Long text folds behind "Show more". Tabbing into the hidden part opens it. */
function Fold({ max, children }: { max: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const text = box.current?.firstElementChild;
    if (!text) return;
    // A little too long shows whole: the button would take as much room.
    const measure = () => setLong(text.clientHeight > max * 1.25);
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(text);
    return () => sizes.disconnect();
  }, [max]);
  const folded = long && !open;
  return (
    <div>
      <div
        ref={box}
        style={folded ? { maxHeight: max } : undefined}
        className={cn("min-w-0 max-w-[75ch] scroll-mt-16 text-sm", folded ? "overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)]" : "overflow-x-auto")}
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) setOpen(true);
        }}
      >
        <div>{children}</div>
      </div>
      {long ? (
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open}
          className="-ml-3 mt-1 rounded-full text-muted-foreground"
          onClick={() => {
            setOpen(!open);
            // Folding from the end of a long text would leave you far below it.
            if (open) requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest" }));
          }}
        >
          <Icon name="ChevronDown" className={cn("size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
          {open ? "Show less" : "Show more"}
        </Button>
      ) : null}
    </div>
  );
}

const STOPS = ["To do", "In progress", "Done"];
/** How much of the way each stage has behind it, of 100. */
const WAY: Record<Stage, number> = { todo: 0, doing: 50, stuck: 50, checking: 75, done: 100 };

/** The way from to do to done, filled as far as the ticket got. The stop it is at is the status itself, so you move it there. */
function Track({ stage, pill }: { stage: Stage; pill: ReactNode }) {
  const at = stage === "todo" ? 0 : stage === "done" ? 2 : 1;
  return (
    <div>
      <div aria-hidden className="h-1.5 rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full bg-current opacity-80 duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-safe:transition-[width]", STAGE[stage].ring)}
          style={{ width: `max(0.75rem, ${WAY[stage]}%)` }}
        />
      </div>
      <div className="mt-2.5 grid min-h-7 grid-cols-3 items-center text-xs text-muted-foreground">
        {STOPS.map((stop, i) => (
          <span key={stop} className={cn("flex min-w-0", i === 1 && "justify-center", i === 2 && "justify-end")}>
            {i === at ? pill : stop}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One piece per child, finished ones first. */
function Pieces({ stages }: { stages: Stage[] }) {
  return (
    <div aria-hidden className="flex gap-1">
      {[...stages]
        .sort((a, b) => (a === "done" ? -1 : b === "done" ? 1 : RANK[a] - RANK[b]))
        .map((stage, i) => (
          <span key={i} className={cn("h-1 min-w-0 flex-1 rounded-full", stage === "todo" ? "bg-muted" : cn("bg-current opacity-80", STAGE[stage].ring))} />
        ))}
    </div>
  );
}

/** What an issue's children are called, by its own level. */
function childrenTitle(level: number): string {
  if (level >= 2) return "Epics and issues in this initiative";
  if (level === 1) return "Issues in this epic";
  return "Subtasks";
}

export interface Position {
  index: number;
  total: number;
}

function Loaded({ rpc, d, onOpen, onChanged }: { rpc: Rpc; d: TicketDetail; onOpen: Open; onChanged: OnChanged }) {
  const { pill, panel, stage } = useStatusChanger(rpc, d, onChanged);
  const assignee = useAssigneeChanger(rpc, d, onChanged);
  const stages = d.children.map((c) => stageOf(c.status, c.category));
  return (
    <>
      <header className="space-y-6">
        <div className="space-y-3">
          {d.ancestors.length > 0 ? (
            <nav aria-label="Hierarchy" className="-ml-1.5 flex min-w-0 flex-wrap items-center text-xs text-muted-foreground">
              <Lineage nodes={d.ancestors} onOpen={onOpen} />
            </nav>
          ) : null}
          <div className="flex items-start gap-3.5">
            <TypeChip type={d.type} level={d.level} />
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-pretty text-xl font-semibold leading-snug">{d.summary}</h2>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono text-foreground">{d.key}</span>, {d.type} in {d.project}.{" "}
                <span title={new Date(d.created).toLocaleString()}>
                  {d.reporter ? `${d.reporter} created it` : "Created"} {ago(d.created)}
                </span>
                , <span title={new Date(d.updated).toLocaleString()}>last changed {ago(d.updated)}</span>.
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <Track stage={stage} pill={pill} />
          {panel}
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="-ml-1 flex min-w-0" title="Assignee">
              {assignee.button}
            </span>
            {d.priority ? (
              <span title="Priority">
                <PriorityMark priority={d.priority} />
              </span>
            ) : null}
            {d.labels.length > 0 ? (
              <ul aria-label="Labels" className="flex flex-wrap gap-1.5">
                {d.labels.map((l) => (
                  <li key={l} className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                    {l}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {assignee.panel}
        </div>
      </header>

      <Section title="Description">
        {d.description ? (
          <Fold max={420}>
            <Markdown content={d.description} />
          </Fold>
        ) : (
          <p className="text-sm text-muted-foreground">Nobody wrote one yet.</p>
        )}
      </Section>

      {d.children.length > 0 || d.level >= 1 ? (
        <Section title={childrenTitle(d.level)} aside={d.children.length > 0 ? `${stages.filter((s) => s === "done").length} of ${d.children.length} done` : undefined}>
          {d.children.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing under this {d.type.toLowerCase()} yet.</p>
          ) : (
            <>
              {stages.length > 1 ? <Pieces stages={stages} /> : null}
              <ul className={cn("@container/list", ROWS)}>
                {nestSubtasks(d.children).map(({ ticket, depth }) => (
                  <Row key={ticket.key} ticket={ticket} rpc={rpc} depth={depth} onOpen={onOpen} onChanged={onChanged} />
                ))}
              </ul>
            </>
          )}
        </Section>
      ) : null}

      <Section title="Comments" aside={d.comments.length || undefined}>
        {d.comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : (
          <ul className="space-y-6">
            {d.comments.map((c, i) => (
              <li key={i} className="flex gap-3.5">
                <Avatar name={c.author} className="size-7" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex min-h-7 flex-wrap items-center gap-x-2 text-sm">
                    <span className="font-medium">{c.author}</span>
                    <span className="text-xs text-muted-foreground" title={new Date(c.created).toLocaleString()}>
                      {ago(c.created)}
                    </span>
                  </p>
                  <Fold max={260}>
                    <Markdown content={c.body} />
                  </Fold>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

export function DetailView({
  rpc,
  issueKey,
  version,
  position,
  onPrev,
  onNext,
  onClose,
  onOpen,
  onChanged,
}: {
  rpc: Rpc;
  issueKey: string;
  /** Bumped when any status changes, so the open ticket re-reads. */
  version: number;
  position: Position | null;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onOpen: Open;
  onChanged: OnChanged;
}) {
  const [detail, setDetail] = useState<TicketDetail | null>(detailCache.get(issueKey) ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    rpc.call("ticket_detail", { key: issueKey }).then(
      (d) => {
        detailCache.set(issueKey, d);
        if (live) {
          setDetail(d);
          setError(null);
        }
      },
      (c: unknown) => live && setError(message(c)),
    );
    return () => {
      live = false;
    };
  }, [rpc, issueKey, version]);
  const parent = detail?.ancestors[0];

  return (
    <div data-pane className="space-y-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 bg-background py-1">
        <Button variant="ghost" size="sm" className="-ml-2 rounded-full" onClick={onClose}>
          <Icon name="ChevronLeft" className="size-4" />
          <span className="@5xl:hidden">My Tickets</span>
          <span className="hidden @5xl:inline">Close</span>
        </Button>
        {parent ? (
          <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => onOpen(parent.key)}>
            Up to {parent.key}
          </Button>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-1">
          {detail ? (
            <UrlLink
              href={detail.url}
              aria-label="Open in Jira"
              title="Open in Jira"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="hidden @2xl:inline">Open in Jira</span>
              <Icon name="ExternalLink" className="size-3.5" aria-hidden />
            </UrlLink>
          ) : null}
          {position ? (
            <span className="px-1 text-xs tabular-nums text-muted-foreground">
              {position.index + 1} of {position.total}
            </span>
          ) : null}
          <Button variant="outline" size="icon" className="size-8 rounded-full" aria-label="Previous ticket" disabled={!position || position.index === 0} onClick={onPrev}>
            <Icon name="ChevronLeft" className="size-4" />
          </Button>
          <Button variant="outline" size="icon" className="size-8 rounded-full" aria-label="Next ticket" disabled={!position || position.index >= position.total - 1} onClick={onNext}>
            <Icon name="ChevronRight" className="size-4" />
          </Button>
        </span>
      </div>
      {error ? <Problem>{error}</Problem> : null}
      {detail ? <Loaded rpc={rpc} d={detail} onOpen={onOpen} onChanged={onChanged} /> : error ? null : <Tiles rows={3} />}
    </div>
  );
}
