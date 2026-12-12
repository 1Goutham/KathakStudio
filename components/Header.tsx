"use client";
import { useEffect, useState } from "react";
import { nav, site } from "@/lib/content";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // the bar tucks away while reading downwards and returns on any upward scroll
    let lastY = window.scrollY, raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY, dy = y - lastY;
      setScrolled(y > 40);
      if (Math.abs(dy) > 6) { setTucked(dy > 0 && y > 520); lastY = y; }
      document.documentElement.classList.toggle("past-hero", y > window.innerHeight * 0.6);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <header className={`header ${scrolled ? "is-scrolled" : ""} ${tucked && !open ? "is-tucked" : ""} ${open ? "is-open" : ""}`}>
      <div className="container header-inner">
        <a href="#top" className="brand" aria-label={`${site.name}, The Kathak Studio, back to top`} onClick={() => setOpen(false)}>
          {/* eslint-disable @next/next/no-img-element */}
          <img className="brand-wm brand-wm-dark" src="/logo-wordmark-dark-480.png" srcSet="/logo-wordmark-dark-480.png 480w, /logo-wordmark-dark-960.png 960w" sizes="(max-width: 760px) 160px, 210px" alt="" width={160} height={65} />
          <img className="brand-wm brand-wm-light" src="/logo-wordmark-light-480.png" srcSet="/logo-wordmark-light-480.png 480w, /logo-wordmark-light-960.png 960w" sizes="(max-width: 760px) 160px, 210px" alt="" width={160} height={65} />
          {/* eslint-enable @next/next/no-img-element */}
        </a>
        <nav className="nav" aria-label="Primary">
          {nav.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.label}</a>
          ))}
          <a href="#begin" className="btn btn-small" onClick={() => setOpen(false)}>Begin</a>
        </nav>
        <button className="burger" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
