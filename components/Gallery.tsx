"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gallery } from "@/lib/content";
import Split, { wordCount } from "./Split";

/**
 * Studio journal: one compact screen holding every photo on a loose board.
 *  - Drag (or swipe sideways / two-finger scroll horizontally) to wander; momentum
 *    and soft edges. Photos sit at slightly different depths, so panning has parallax.
 *  - Darkroom reveal: prints develop from dark, blurred and colourless, rippling
 *    out from the centre the first time the board comes into view.
 *  - Hover lifts one photo and dims the rest; click opens it full screen
 *    (arrows, keyboard, swipe).
 */
type Item = (typeof gallery.items)[number];
type Spot = { left: number; top: number; w: number; h: number; depth: number };
const pad = (n: number) => String(n).padStart(2, "0");
const srcSet = (b: string) => `${b}-640.webp 640w, ${b}-1280.webp 1280w, ${b}-2000.webp 2000w`;
const COLS = 6;
const STAGGER = [0.1, 0.55, 0.25, 0.7, 0.05, 0.45];
const DEPTH = [1, 0.975, 1.02, 0.985, 1.03, 0.97, 1.01, 0.98, 1.025, 0.99, 0.965, 1.015, 0.98, 1.025, 0.975, 1.005, 0.99, 1.02];

function layout(items: readonly Item[], vw: number) {
  const colW = Math.round(Math.min(320, Math.max(170, vw * 0.21)));
  const gap = Math.round(colW * 0.2);
  const padX = Math.round(colW * 0.5), padY = Math.round(colW * 0.4);
  const heights = STAGGER.map((s) => padY + s * colW);
  const spots: Spot[] = items.map((it, i) => {
    const c = heights.indexOf(Math.min(...heights));
    const h = Math.round(colW * (it.h > it.w ? 1.32 : 0.74));
    const spot = { left: padX + c * (colW + gap), top: Math.round(heights[c]), w: colW, h, depth: DEPTH[i % DEPTH.length] };
    heights[c] += h + gap;
    return spot;
  });
  return { spots, width: padX * 2 + COLS * colW + (COLS - 1) * gap, height: Math.round(Math.max(...heights) + padY) };
}

export default function Gallery() {
  const items = gallery.items as readonly Item[];
  const boardRef = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(1440);
  const board = useMemo(() => layout(items, vw), [items, vw]);
  const [open, setOpen] = useState<number | null>(null);
  const dragged = useRef(false);
  const api = useRef<{ focus: (i: number) => void } | null>(null);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const el = boardRef.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const photos = Array.from(el.querySelectorAll<HTMLElement>(".ph"));
    const s = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
    let settleTimer = 0;
    let bw = 0, bh = 0, raf = 0, dragging = false, last = { x: 0, y: 0, t: 0 }, start = { x: 0, y: 0 };

    const bounds = () => ({ minX: Math.min(0, bw - board.width), minY: Math.min(0, bh - board.height) });
    const clampSoft = (v: number, min: number, max: number) => (v > max ? max + (v - max) * 0.35 : v < min ? min + (v - min) * 0.35 : v);
    const measure = () => {
      bw = el.clientWidth; bh = el.clientHeight;
      const b = bounds();
      s.tx = s.x = b.minX / 2; s.ty = s.y = b.minY / 2;   // start centred
      paint();
    };
    const paint = () => {
      photos.forEach((p, i) => {
        const d = board.spots[i]?.depth ?? 1;
        p.style.transform = `translate3d(${(s.x * d).toFixed(1)}px, ${(s.y * d).toFixed(1)}px, 0)`;
      });
    };
    const loop = () => {
      const b = bounds();
      if (!dragging) {
        s.tx += s.vx; s.ty += s.vy; s.vx *= 0.92; s.vy *= 0.92;
        // spring back inside the edges
        if (s.tx > 0) s.tx += (0 - s.tx) * 0.15; if (s.tx < b.minX) s.tx += (b.minX - s.tx) * 0.15;
        if (s.ty > 0) s.ty += (0 - s.ty) * 0.15; if (s.ty < b.minY) s.ty += (b.minY - s.ty) * 0.15;
      }
      const k = reduce ? 1 : 0.2;
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
      paint();
      const moving = dragging || Math.abs(s.vx) + Math.abs(s.vy) > 0.05 || Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.3;
      raf = moving ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true; dragged.current = false;
      start = { x: e.clientX, y: e.clientY };
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
      s.vx = s.vy = 0;
      el.classList.add("is-dragging");
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - last.x, dy = e.pointerType === "mouse" ? e.clientY - last.y : 0;
      if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 6) { dragged.current = true; el.classList.add("was-dragged"); }
      const b = bounds();
      s.tx = clampSoft(s.tx + dx, b.minX, 0); s.ty = clampSoft(s.ty + dy, b.minY, 0);
      const now = performance.now(), dt = Math.max(now - last.t, 1);
      s.vx = (dx / dt) * 16; s.vy = (dy / dt) * 16;
      last = { x: e.clientX, y: e.clientY, t: now };
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false; el.classList.remove("is-dragging");
      kick();
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;   // vertical wheel keeps scrolling the page
      e.preventDefault();
      const b = bounds();
      s.tx = Math.min(0, Math.max(b.minX, s.tx - e.deltaX)); kick();
    };
    api.current = {
      focus: (i) => {
        const sp = board.spots[i]; if (!sp) return;
        const b = bounds();
        s.tx = Math.min(0, Math.max(b.minX, bw / 2 - (sp.left + sp.w / 2)));
        s.ty = Math.min(0, Math.max(b.minY, bh / 2 - (sp.top + sp.h / 2)));
        kick();
      },
    };

    // darkroom reveal: develop outward from the centre of the view
    const develop = () => {
      const cx = bw / 2 - s.x, cy = bh / 2 - s.y;
      photos.forEach((p, i) => {
        const sp = board.spots[i]; if (!sp) return;
        const dist = Math.hypot(sp.left + sp.w / 2 - cx, sp.top + sp.h / 2 - cy);
        p.style.setProperty("--dl", `${Math.round(dist * 0.9)}ms`);
      });
      el.classList.add("is-developed");
      // once every print has developed, switch to the quick hover timing
      const maxDelay = Math.max(0, ...photos.map((p) => parseInt(p.style.getPropertyValue("--dl")) || 0));
      settleTimer = window.setTimeout(() => el.classList.add("is-settled"), maxDelay + 1900);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { develop(); io.disconnect(); } }, { threshold: 0.35 });

    measure();
    if (reduce) el.classList.add("is-developed", "is-settled"); else io.observe(el);
    const ro = new ResizeObserver(measure); ro.observe(el);
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(settleTimer);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [board]);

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
        <div>
          <p className="eyebrow">{gallery.eyebrow}</p>
          <h2 data-split>
            <Split text={gallery.titleLead} /> <em><Split text={gallery.titleAccent} start={wordCount(gallery.titleLead)} /></em>
          </h2>
        </div>
        <p className="gal-lede">{gallery.intro}</p>
      </div>

      <div className="gal-board" ref={boardRef} role="region" aria-label="Photo board. Drag to explore, or tab through the photos.">
        {items.map((it, i) => {
          const sp = board.spots[i];
          return (
            <button
              key={i}
              type="button"
              className="ph"
              style={{ left: sp.left, top: sp.top, width: sp.w, height: sp.h, zIndex: Math.round(sp.depth * 10) } as React.CSSProperties}
              onClick={() => { if (!dragged.current) setOpen(i); }}
              onFocus={() => api.current?.focus(i)}
              aria-label={`Open photo ${i + 1} of ${items.length}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${it.base}-640.webp`} srcSet={srcSet(it.base)} sizes="(max-width: 700px) 45vw, 22vw" alt={it.alt} loading="lazy" decoding="async" draggable={false} />
              <span className="ph-num" aria-hidden="true">{pad(i + 1)}</span>
            </button>
          );
        })}
        <span className="gal-hint" aria-hidden="true">Drag to explore</span>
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
            <figcaption><span>{pad(open + 1)} / {pad(items.length)}</span></figcaption>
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
