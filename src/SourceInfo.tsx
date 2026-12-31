import { useState, useId, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Info, X, ArrowUpRight } from "lucide-react";
import { publisherDate, type Note } from "./sourceNotes";
import { stamp } from "./model";
import "./sourceInfo.css";

function PublisherTime({ url }: { url: string }) {
  const [value, setValue] = useState("Checking ArcGIS…");
  useEffect(() => {
    const abort = new AbortController();
    async function read() {
      let date = null;
      try {
        const res = await fetch(url + "?f=json", {
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]),
        });
        if (res.ok) date = publisherDate(await res.json());
      } catch {
        /* Metadata is independent of the map response. */
      }
      if (!abort.signal.aborted) setValue(date ? stamp(date) : "Unavailable");
    }
    read();
    return () => abort.abort();
  }, [url]);
  return (
    <>
      <dt>Publisher data edit</dt>
      <dd>{value}</dd>
    </>
  );
}

function SourcePanel({ note, close }: { note: Note; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      className="sourcePanel"
      aria-labelledby={heading}
      ref={ref}
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <article>
        <div className="sourceHeading">
          <span>Source &amp; method</span>
          <button
            aria-label="Close source details"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <h1 id={heading}>{note.title}</h1>
        <p className="publisher">{note.publisher}</p>
        <dl>
          {note.dates.map(([label, date]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{date}</dd>
            </div>
          ))}
          {note.metadata && (
            <div>
              <PublisherTime key={note.metadata} url={note.metadata} />
            </div>
          )}
        </dl>
        <h2>How Gridwatch uses this data</h2>
        <ol>
          {note.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="limitations">{note.caveat}</p>
        <h2>Sources &amp; documentation</h2>
        <div className="references">
          {note.links.map(([label, url]) => (
            <a key={url} href={url} target="_blank" rel="noopener">
              {label}
              <ArrowUpRight />
            </a>
          ))}
        </div>
      </article>
    </dialog>,
    document.body,
  );
}

export function SourceInfo({ note, text }: { note: Note; text?: string }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number>(0);
  function show() {
    clearTimeout(timer.current);
    if (!open) setHover(true);
  }
  function hide() {
    clearTimeout(timer.current);
    setHover(false);
  }
  function leave() {
    timer.current = window.setTimeout(hide, 130);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!hover) return;
    const button = trigger.current!,
      box = tip.current!;
    function position() {
      const b = button.getBoundingClientRect(),
        w = box.offsetWidth,
        h = box.offsetHeight;
      box.style.left =
        Math.max(8, Math.min(innerWidth - w - 8, b.left + (b.width - w) / 2)) +
        "px";
      box.style.top =
        Math.max(
          6,
          Math.min(
            innerHeight - h - 6,
            b.top >= h + 10 ? b.top - h - 6 : b.bottom + 6,
          ),
        ) + "px";
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        hide();
      }
    }
    position();
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", position);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", position);
      window.removeEventListener("keydown", key, true);
    };
  }, [hover]);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={"sourceButton" + (text ? " withText" : "")}
        aria-label={"Source details for " + note.title}
        aria-haspopup="dialog"
        aria-describedby={hover ? id : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") show();
        }}
        onPointerLeave={leave}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) show();
        }}
        onBlur={hide}
        onClick={() => {
          hide();
          setOpen(true);
        }}
      >
        <Info aria-hidden />
        {text}
      </button>
      {hover &&
        createPortal(
          <div
            id={id}
            role="tooltip"
            ref={tip}
            className="sourceTip"
            onPointerEnter={show}
            onPointerLeave={leave}
          >
            {note.brief}
            <span>Select the info icon for details</span>
          </div>,
          trigger.current?.closest("dialog") ?? document.body,
        )}
      {open && (
        <SourcePanel
          note={note}
          close={() => {
            setOpen(false);
            hide();
          }}
        />
      )}
    </>
  );
}
