"use client";
import { useEffect, useRef } from "react";
import { voices } from "@/lib/content";

/**
 * Two rows of Google reviews drifting in opposite directions.
 * Scrolling the page gives them a little push; hovering a row eases it to a stop
 * so a review can be read. Runs only while the rows are on screen.
 */
type Review = { body: string; name: string };

const G = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8Z" />
  </svg>
);

function Card({ r }: { r: Review }) {
  return (
    <figure className="rv">
      <div className="rv-top">
        <span className="rv-stars" aria-label="5 out of 5 stars">★★★★★</span>
        {G}
      </div>
      <blockquote>&ldquo;{r.body}&rdquo;</blockquote>
      <figcaption>
        <span className="rv-avatar" aria-hidden="true">{r.name.charAt(0)}</span>
        {r.name}
      </figcaption>
    </figure>
  );
}

function Row({ items, dir, rowRef }: { items: Review[]; dir: 1 | -1; rowRef: (el: HTMLDivElement | null) => void }) {
  return (
    <div className="rv-row" data-dir={dir} ref={rowRef}>
      <div className="rv-track">
        {[...items, ...items].map((r, i) => <Card key={i} r={r} />)}
      </div>
    </div>
  );
}

export default function ReviewsMarquee() {
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const half = Math.ceil(voices.reviews.length / 2);
  const a = voices.reviews.slice(0, half), b = voices.reviews.slice(half);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = rows.current.filter(Boolean) as HTMLDivElement[];
    const state = els.map((el) => ({
      el, track: el.firstElementChild as HTMLElement, dir: Number(el.dataset.dir) as 1 | -1,
      x: 0, speed: 1, target: 1, width: 0,
    }));
    const measure = () => state.forEach((s) => { s.width = s.track.scrollWidth / 2; });
    measure();
    state.forEach((s) => {
      s.el.addEventListener("pointerenter", () => { s.target = 0; });
      s.el.addEventListener("pointerleave", () => { s.target = 1; });
    });

    let boost = 0, lastY = window.scrollY, raf = 0, prev = 0, visible = false;
    const onScroll = () => { const y = window.scrollY; boost = Math.min(6, boost + Math.abs(y - lastY) * 0.04); lastY = y; };
    const BASE = 32; // px per second
    const frame = (now: number) => {
      const dt = prev ? Math.min((now - prev) / 1000, 0.05) : 0; prev = now;
      boost *= Math.pow(0.04, dt);
      state.forEach((s) => {
        s.speed += (s.target - s.speed) * Math.min(1, dt * 4);
        s.x += s.dir * -1 * BASE * (s.speed * (1 + boost)) * dt;
        if (s.width) { if (s.x <= -s.width) s.x += s.width; if (s.x > 0) s.x -= s.width; }
        s.track.style.transform = `translate3d(${s.x.toFixed(2)}px, 0, 0)`;
      });
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    // start rows offset so the two lines never align
    state.forEach((s) => { s.x = s.dir === 1 ? 0 : -s.width / 2; s.track.style.transform = `translate3d(${s.x}px,0,0)`; });

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !reduce;
      if (visible && !raf) { prev = 0; raf = requestAnimationFrame(frame); }
    }, { rootMargin: "100px" });
    if (els[0]?.parentElement) io.observe(els[0].parentElement);
    const ro = new ResizeObserver(measure); els.forEach((e) => ro.observe(e));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, []);

  return (
    <div className="rv-wrap">
      <Row items={a} dir={1} rowRef={(el) => { rows.current[0] = el; }} />
      <Row items={b} dir={-1} rowRef={(el) => { rows.current[1] = el; }} />
    </div>
  );
}
