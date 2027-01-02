import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Activity,
  BookOpen,
  ChartNoAxesColumn,
  ClipboardCheck,
  Layers,
  MapPinned,
  ListChecks,
  FileText,
} from "lucide-react";
const pages = {
  analytics: ["Overview", ChartNoAxesColumn],
  "area-study": ["Area study", MapPinned],
  districts: ["Districts", Layers],
  "gis-review": ["GIS review", ListChecks],
  brief: ["Brief", FileText],
  status: ["Status", Activity],
  "gis-tools": ["GIS tools", BookOpen],
  "review-lab": ["Review lab", ClipboardCheck],
} as const;
type Page = keyof typeof pages;
export type WorkspaceState<T extends Page> = {
  page: T | undefined;
  go: (next: T) => void;
  back: () => void;
  tabs: readonly T[];
};
export const analyticsPages = [
  "analytics",
  "area-study",
  "districts",
  "gis-review",
  "brief",
  "status",
] as const;
export const toolPages = ["gis-tools", "review-lab"] as const;

// A single history entry per workspace lets Back return to the same map.
export function useWorkspace<T extends Page>(tabs: readonly T[]) {
  function read() {
    return tabs.find(
      (page) =>
        location.hash === "#" + page ||
        (page === "brief" && location.hash.startsWith("#brief/")),
    );
  }
  const [page, setPage] = useState(read);
  const opener = useRef<HTMLElement | null>(null);
  function go(next: T) {
    if (page === next) return;
    if (!page) {
      opener.current = document.activeElement as HTMLElement;
      history.pushState({ fromGridwatch: true }, "", "#" + next);
    } else history.replaceState(history.state, "", "#" + next);
    setPage(next);
  }
  function back() {
    if (history.state?.fromGridwatch) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      setPage(undefined);
    }
  }
  useEffect(() => {
    const sync = () => {
      document
        .querySelectorAll<HTMLDialogElement>("dialog[open]")
        .forEach((d) => d.close());
      setPage(read());
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [tabs]);
  useEffect(() => {
    if (!page) {
      opener.current?.focus({ preventScroll: true });
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]") &&
        !(e.target instanceof HTMLInputElement && e.target.value)
      )
        back();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page]);
  return { page, go, back, tabs };
}

export function Workspace<T extends Page>({
  page,
  go,
  back,
  tabs,
  title,
  children,
}: WorkspaceState<T> & {
  title: string;
  children: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (!page) {
      wasOpen.current = false;
      return;
    }
    scroll.current?.scrollTo(0, 0);
    if (!wasOpen.current) heading.current?.focus({ preventScroll: true });
    wasOpen.current = true;
    const oldTitle = document.title;
    document.title = pages[page][0] + " · " + title + " · Gridwatch";
    return () => {
      document.title = oldTitle;
    };
  }, [page, title]);
  return (
    <div className="workspace" role="main" aria-label={title} hidden={!page}>
      <div className="workspaceBar">
        <div className="workWidth">
          <div className="brand">
            <img src="./bolt.svg" alt="Gridwatch" />
            <span aria-hidden>Gridwatch</span>
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <button className="backMap" onClick={back}>
            <ArrowLeft />
            Back to map
          </button>
        </div>
      </div>
      <div className="workspaceNav" hidden={!tabs.length}>
        <div
          className="workWidth"
          role="navigation"
          aria-label={title + " sections"}
        >
          {tabs.map((key) => {
            const [name, Icon] = pages[key];
            return (
              <button
                key={key}
                aria-current={key === page ? "page" : undefined}
                onClick={() => go(key)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </div>
      </div>
      <div className="workScroll" ref={scroll}>
        <div className="workWidth workContent">{children}</div>
      </div>
    </div>
  );
}
