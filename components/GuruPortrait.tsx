"use client";
import { useEffect, useRef } from "react";

/**
 * Guru portrait: the cut-out is framed waist-up inside a temple arch over a warm
 * backdrop, with the photo's own edges kept outside the arch. A ring of flames sits
 * behind her head like the Nataraja's prabha and turns gently with scroll.
 *
 * Reveal (once, when in view): gold outline rises -> arch fills from below ->
 * flame ring turns in -> she rises into the frame -> name tag slides in.
 * Afterwards the pointer adds gentle depth: figure and background drift apart.
 */

export default function GuruPortrait({ name, role }: { name: string; role: string }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("is-revealed"); io.disconnect(); }
    }, { threshold: 0.35 });
    if (reduce) el.classList.add("is-revealed"); else io.observe(el);

    // pointer depth
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const loop = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", y.toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (reduce || e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 1.2)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.2)));
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const section = el.closest("section") ?? el;
    section.addEventListener("pointermove", onMove as EventListener, { passive: true });
    const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); };
    section.addEventListener("pointerleave", onLeave);
    return () => {
      io.disconnect(); cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove as EventListener);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const flames = Array.from({ length: 24 }, (_, i) => i * 15);

  return (
    <div className="g-stage" ref={stage}>
      {/* inside the arch */}
      <div className="g-arch">
        <div className="g-arch-bg" />
        <svg className="g-halo" viewBox="-100 -100 200 200" aria-hidden="true">
          <circle r="70" className="g-halo-ring" />
          <circle r="62" className="g-halo-ring thin" />
          <circle r="54" className="g-halo-dots" />
          {flames.map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0 -72 C 5 -79, 4 -86, 0 -93 C -4 -86, -5 -79, 0 -72 Z" />
          ))}
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="g-fig g-fig-in" src="/guru-ishvarya.webp" alt={`${name}, founder of Tribhang, speaking at a studio gathering`} width={1006} height={1557} />
      </div>

      {/* gold outline, offset evenly around the arch */}
      <div className="g-frame" aria-hidden="true" />

      <div className="g-tag">
        <span className="g-tag-name">{name}</span>
        <span className="g-tag-role">{role}</span>
      </div>
    </div>
  );
}
