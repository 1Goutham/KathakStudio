"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gallery } from "@/lib/content";
import Split, { wordCount } from "./Split";

/**
 * Studio journal.
 *  1. A cinematic opener: the first photo starts as a framed inset and opens to the
 *     full screen as you scroll (clip-path driven by scroll), with a line of text.
 *  2. A three-column collage whose columns drift at different speeds; each photo
 *     unmasks as it arrives, warms to full colour on hover and opens in a lightbox
 *     (arrows, keyboard and swipe).
 */
type Item = (typeof gallery.items)[number];
const pad = (n: number) => String(n).padStart(2, "0");
const srcSet = (b: string) => `${b}-640.webp 640w, ${b}-1280.webp 1280w, ${b}-2000.webp 2000w`;
const SPEEDS = [-0.07, 0.05, -0.11];

export default function Gallery() {
  const items = gallery.items as readonly Item[];
  const feature = items[0];
  const rest = items.slice(1);
  const featureRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  // balance the collage into three columns by height
  const columns = useMemo(() => {
    const cols: { item: Item; idx: number }[][] = [[], [], []];
    const heights = [0, 0, 0];
    rest.forEach((item, i) => {
      const c = heights.indexOf(Math.min(...heights));
      cols[c].push({ item, idx: i + 1 });
      heights[c] += item.h / item.w + 0.18;
    });
    return cols;
  }, [rest]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const feat = featureRef.current!, grid = gridRef.current!;
    const cols = Array.from(grid.querySelectorAll<HTMLElement>(".gm-col"));

    // reveal tiles as they arrive
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -10% 0px", threshold: 0.1 });
    grid.querySelectorAll(".gm-item").forEach((el) => (reduce ? el.classList.add("is-in") : io.observe(el)));

    let raf = 0;
    const frame = () => {
      raf = 0;
      const vh = window.innerHeight;
      // opener: 0 when its block reaches the top, 1 after one viewport of scroll
      const fr = feat.getBoundingClientRect();
      const fp = Math.min(1, Math.max(0, -fr.top / Math.max(1, fr.height - vh)));
      feat.style.setProperty("--fp", (reduce ? 1 : fp).toFixed(4));
      // collage drift
      if (!reduce && window.innerWidth > 700) {
        const gr = grid.getBoundingClientRect();
        const gp = (vh - gr.top) / (vh + gr.height) - 0.5;   // -0.5 .. 0.5 while on screen
        cols.forEach((c, i) => { c.style.transform = `translate3d(0, ${(gp * SPEEDS[i] * 900).toFixed(1)}px, 0)`; });
      } else cols.forEach((c) => { c.style.transform = ""; });
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    frame();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick); };
  }, []);

  // lightbox
  const go = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + items.length) % items.length)), [items.length]);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.documentElement.classList.add("lb-open");
    window.addEventListener("keydown", onKey);
    return () => { document.documentElement.classList.remove("lb-open"); window.removeEventListener("keydown", onKey); };
  }, [open, go]);
  const swipe = useRef<number | null>(null);

  return (
    <section id="gallery" className="gallery" aria-label="Photo gallery">
      <div className="container gal-head">
        <p className="eyebrow">{gallery.eyebrow}</p>
        <h2 data-split>
          <Split text={gallery.titleLead} /> <em><Split text={gallery.titleAccent} start={wordCount(gallery.titleLead)} /></em>
        </h2>
        <p className="gal-lede">{gallery.intro}</p>
      </div>

      {/* cinematic opener */}
      <div className="gal-feature" ref={featureRef}>
        <div className="gal-feature-sticky">
          <button type="button" className="gal-feature-frame" onClick={() => setOpen(0)} aria-label={`Open photo: ${feature.caption}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${feature.base}-2000.webp`} srcSet={srcSet(feature.base)} sizes="100vw" alt={feature.alt} />
            <span className="gal-feature-shade" aria-hidden="true" />
            <span className="gal-feature-text">
              <span className="gal-feature-num">(01)</span>
              <span className="gal-feature-line">{gallery.featureLine}</span>
              <span className="gal-feature-cap">{feature.caption}</span>
            </span>
          </button>
        </div>
      </div>

      {/* drifting collage */}
      <div className="container gm" ref={gridRef}>
        {columns.map((col, ci) => (
          <div className="gm-col" key={ci}>
            {col.map(({ item, idx }) => (
              <figure className="gm-item" key={idx} style={{ "--ar": `${item.w} / ${item.h}` } as React.CSSProperties}>
                <button type="button" className="gm-frame" onClick={() => setOpen(idx)} aria-label={`Open photo ${idx + 1}: ${item.caption}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${item.base}-1280.webp`} srcSet={srcSet(item.base)} sizes="(max-width: 700px) 50vw, 33vw" alt={item.alt} loading="lazy" decoding="async" />
                  <span className="gm-cap">
                    <span className="gm-num">({pad(idx + 1)})</span>
                    <span>{item.caption}</span>
                  </span>
                </button>
              </figure>
            ))}
          </div>
        ))}
      </div>

      {open !== null && typeof document !== "undefined" && createPortal(
        <div
          className="lightbox" role="dialog" aria-modal="true" aria-label={items[open].caption} data-lenis-prevent
          onClick={() => setOpen(null)}
          onPointerDown={(e) => { swipe.current = e.clientX; }}
          onPointerUp={(e) => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 50) { e.stopPropagation(); go(e.clientX < swipe.current ? 1 : -1); } swipe.current = null; }}
        >
          <figure onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={open} src={`${items[open].base}-2000.webp`} alt={items[open].alt} draggable={false} />
            <figcaption><span>({pad(open + 1)} / {pad(items.length)})</span> {items[open].caption}</figcaption>
          </figure>
          <button type="button" className="lb-btn lb-prev" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo">←</button>
          <button type="button" className="lb-btn lb-next" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo">→</button>
          <button type="button" className="lb-btn lb-close" onClick={() => setOpen(null)} aria-label="Close">✕</button>
        </div>,
        document.body
      )}
    </section>
  );
}
