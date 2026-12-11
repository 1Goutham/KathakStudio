"use client";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gallery } from "@/lib/content";

/**
 * "Studio journal": a horizontal photo timeline driven by vertical scroll.
 * The section pins while its track slides sideways; photos unmask as they arrive,
 * drift inside their frames (parallax), and open in a lightbox. A HUD shows the
 * current chapter, a running counter and the timeline's progress.
 */

// sizes in --u units (≈ vh, capped on wide-but-short screens); y is the drop from the top line
const LAYOUT = [
  { h: 46, ar: 0.78, y: 4 }, { h: 28, ar: 1.3, y: 38 }, { h: 36, ar: 0.8, y: 0 },
  { h: 50, ar: 0.74, y: 12 }, { h: 26, ar: 1.05, y: 2 }, { h: 34, ar: 1.35, y: 34 },
];
const ACCENTS = new Set([1, 4, 7, 10]);
const pad = (n: number) => String(n).padStart(2, "0");
const srcSet = (b: string) => `${b}-640.webp 640w, ${b}-1280.webp 1280w, ${b}-2000.webp 2000w`;

export default function Gallery() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const chapterEl = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const items = gallery.items;

  useEffect(() => {
    const sec = section.current!, tr = track.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let trackW = 0, vw = 0, vh = 0, top = 0, cur = 0, raf = 0, visible = false;
    let figs: { el: HTMLElement; img: HTMLElement | null; left: number; w: number; speed: number; idx: number }[] = [];

    const measure = () => {
      vw = window.innerWidth; vh = window.innerHeight;
      trackW = tr.scrollWidth;
      // the track moves ~1.5x faster than the page scrolls, so the pinned stretch stays short
      sec.style.height = `${Math.max(vh, (trackW - vw) / 1.5 + vh)}px`;
      top = sec.getBoundingClientRect().top + window.scrollY;
      figs = Array.from(tr.querySelectorAll<HTMLElement>("[data-par]")).map((el) => ({
        el, img: el.querySelector<HTMLElement>("img"), left: el.offsetLeft, w: el.offsetWidth,
        speed: Number(el.dataset.par), idx: Number(el.dataset.idx ?? -1),
      }));
    };

    const frame = () => {
      const max = Math.max(1, sec.offsetHeight - vh);
      const p = Math.min(1, Math.max(0, (window.scrollY - top) / max));
      const target = -p * Math.max(0, trackW - vw);
      cur = reduce ? target : cur + (target - cur) * 0.14;
      tr.style.transform = `translate3d(${cur.toFixed(2)}px, 0, 0)`;
      sec.style.setProperty("--gp", p.toFixed(4));

      let best = -1, bestD = Infinity;
      for (const f of figs) {
        const left = f.left + cur, center = left + f.w / 2;
        if (left < vw * 0.94) f.el.classList.add("is-in");
        if (!reduce) {
          const off = (center - vw / 2) * f.speed;
          if (f.img) f.img.style.transform = `translate3d(${(-off).toFixed(1)}px, 0, 0) scale(1.14)`;
          else f.el.style.transform = `translate3d(${off.toFixed(1)}px, 0, 0)`;
        }
        if (f.idx >= 0) { const d = Math.abs(center - vw * 0.5); if (d < bestD) { bestD = d; best = f.idx; } }
      }
      if (best >= 0) {
        if (counter.current) counter.current.textContent = pad(best + 1);
        if (chapterEl.current) chapterEl.current.textContent = items[best].chapter;
      }
      const settled = Math.abs(target - cur) < 0.3;
      raf = visible && !settled ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

    measure(); frame();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { rootMargin: "200px 0px" });
    // the floating WhatsApp button steps aside while the journal is pinned
    const pin = new IntersectionObserver(([e]) => document.documentElement.classList.toggle("gallery-in", e.isIntersecting), { rootMargin: "-40% 0px -40% 0px" });
    pin.observe(sec);
    io.observe(sec);
    const onResize = () => { measure(); kick(); };
    const ro = new ResizeObserver(onResize); ro.observe(tr);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", kick, { passive: true });
    return () => { io.disconnect(); pin.disconnect(); document.documentElement.classList.remove("gallery-in"); ro.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); window.removeEventListener("scroll", kick); };
  }, [items]);

  // lightbox keys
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

  let lastChapter = "";
  let chapterNo = 0;
  return (
    <section id="gallery" className="gallery" ref={section} aria-label="Photo journal">
      <div className="gal-sticky">
        <div className="gal-track" ref={track}>
          <div className="gal-intro" data-par="0.04">
            <p className="eyebrow">{gallery.eyebrow}</p>
            <h2>{gallery.titleLead}<em>{gallery.titleAccent}</em></h2>
            <p className="gal-lede">{gallery.intro}</p>
            <span className="gal-hint" aria-hidden="true"><i /> Keep scrolling</span>
          </div>

          {items.map((it, i) => {
            const L0 = LAYOUT[i % LAYOUT.length];
            const portrait = it.h > it.w;
            const L = { h: portrait ? L0.h : Math.round(L0.h * 0.78), ar: portrait ? 0.75 : 1.4, y: L0.y };
            const newChapter = it.chapter !== lastChapter;
            if (newChapter) { lastChapter = it.chapter; chapterNo++; }
            return (
              <Fragment key={i}>
                {newChapter && (
                  <div className="gal-chapter" data-par="0.03">
                    <span>({pad(chapterNo)})</span>
                    <b>{it.chapter}</b>
                  </div>
                )}
                <figure
                  className="gal-item"
                  data-par="0.06"
                  data-idx={i}
                  style={{ "--h": L.h, "--ar": L.ar, "--y": L.y } as React.CSSProperties}
                >
                  <span className="gal-num">({pad(i + 1)})</span>
                  <button type="button" className="gal-frame" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${items.length}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${it.base}-1280.webp`} srcSet={srcSet(it.base)} sizes="(max-width: 700px) 70vw, 40vw" alt={it.alt} loading="lazy" decoding="async" draggable={false} />
                  </button>
                </figure>
                {ACCENTS.has(i) && <span className={`gal-sq ${i % 2 ? "is-gold" : ""}`} data-par={i % 2 ? "-0.12" : "0.16"} style={{ "--y": (i * 13) % 56 } as React.CSSProperties} aria-hidden="true" />}
              </Fragment>
            );
          })}

          <div className="gal-outro" data-par="0.04">
            <p>Your frame<br /><em>is waiting.</em></p>
            <a className="btn" href="#observe">Observe a Class</a>
          </div>
        </div>

        <div className="gal-hud" aria-hidden="true">
          <span className="gal-hud-chapter" ref={chapterEl}>{items[0].chapter}</span>
          <span className="gal-hud-bar"><i /></span>
          <span className="gal-hud-count"><span ref={counter}>01</span> / {pad(items.length)}</span>
        </div>
      </div>

      {open !== null && typeof document !== "undefined" && createPortal(
        <div
          className="lightbox" role="dialog" aria-modal="true" aria-label={`Photo ${open + 1} of ${items.length}`} data-lenis-prevent
          onClick={() => setOpen(null)}
          onPointerDown={(e) => { swipe.current = e.clientX; }}
          onPointerUp={(e) => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 50) { e.stopPropagation(); go(e.clientX < swipe.current ? 1 : -1); } swipe.current = null; }}
        >
          <figure onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={open} src={`${items[open].base}-2000.webp`} alt={items[open].alt} draggable={false} />
            <figcaption><span>{pad(open + 1)} / {pad(items.length)}</span> {items[open].chapter}</figcaption>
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
