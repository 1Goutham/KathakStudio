# Tribhang · The Kathak Studio

A single-page Next.js (App Router, TypeScript) site for a Kathak dance studio in Coimbatore.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

## Structure

- `lib/content.ts`: **all copy** (hero, pillars, guru bio, journey, rituals, heritage, testimonials, contact details). Edit here.
- `app/page.tsx`: page sections, in order: Hero → Invitation → Three Pillars → Guru → Journey → Rituals → Heritage → Life at Tribhang → Studio journal (photo gallery) → Voices (scrolling Google reviews) → Observe a Class → Begin Your Journey (form) → Footer.
- `app/globals.css`: design system (maroon / gold / ivory palette, Cormorant Garamond + Jost).
- `components/Statue3D.tsx`: WebGL2 Nataraja in the hero. A dense mesh is displaced by a 16-bit depth map and lit with a normal map, baked AO, a cursor-driven key light, Fresnel rim and a studio environment reflected off the gold. Pointer tilts, drag turns (with flick inertia), hover dollies in, scroll moves the camera. It forms out of gold dust on load (a grainy front rises and sheds lit grains, tumbling chips and powder) and crumbles into falling sand as you scroll away, re-forming when you return. Falls back to the flat image without WebGL2.
- `scripts/build_depth.py`: regenerates `public/nataraja-depth.png` and `public/nataraja-normal.webp` from the cut-out (models flame halo, torus ring, rounded figure, pedestal). Run it again if you swap the statue image.
- `components/Motion.tsx`: scroll reveals (masked word-rise headings, soft fade-up text, unmasking cards, drawing dividers), Lenis smooth scroll and the gold progress line. Respects `prefers-reduced-motion`; content is never hidden without JS.
- `components/Split.tsx`: splits headings into words for the reveal.
- Input-driven extras: `ScrollTimeline` (journey line fills with scroll), `FocusList` (heritage chapter in view is highlighted), `PointerLight` (cursor light on cards).
- `components/Cursor.tsx`: gold cursor: a single polished sphere; it swells in a soft halo on links, bursts on click, opens rings while held, shows ←•→ arrows over the statue, a gold I-beam in text fields and a prohibition sign on disabled controls. Mouse devices only.
- `components/Footer.tsx`: closing quote, logo, navigation, address, contact, the cursor-lit giant wordmark and the back-to-top ring.
- Logos: the official artwork lives in `brand-src/`. `public/logo-wordmark-light-*.png` is the original lockup for the cream header; `public/logo-wordmark-dark-*.png` is the reversed version (ivory ink and wordmark, coral accents) shown while the header sits over the dark hero; `public/logo-badge-*.png` is the round badge on a white disc for the footer. `app/icon.png` and `app/apple-icon.png` are the dancer on an ivory disc.
- Section backgrounds: each light section carries `data-motif` (lotus, mandala, kolam, paisley, rangoli, ghungroo, prabha, padma); the line-art SVGs live in `app/globals.css` and are drawn by `scripts/build_motifs.py`.
- `components/Gallery.tsx`: studio journal: a pinned, horizontally scrolling album of studio photos in four chapters (Beginnings, Riyaz, Stage, Together) with numbered frames, unmask reveals, in-frame parallax, a progress HUD and a lightbox (arrows, keyboard, swipe). Photos live in `public/gallery/gNN-{640,1280,2000}.webp`; order, chapters and alt text in `lib/content.ts` → `gallery.items`.
- `components/ReviewsMarquee.tsx`: two rows of reviews drifting in opposite directions (scroll gives a push, hover pauses). Reviews in `lib/content.ts` → `voices.reviews` are placeholders: replace with the real Google reviews.
- `components/GuruPortrait.tsx`: Guru portrait (cut-out `public/guru-ishvarya-dance.webp`, cleaned and warmed) framed full-length in a temple arch with a flame-ring halo behind her head, a staged reveal and pointer depth.
- `components/` also has `Header`, `EnquiryForm` (opens WhatsApp with the enquiry ready to send), `Motif` (SVG mandala).

## Before launch

- WhatsApp enquiries go to `site.whatsappNumber` in `lib/content.ts` (currently +91 81485 62853).
- Replace placeholder testimonials, reviews and video thumbnails with real, consented content.
- Add a guru portrait to `/public` and swap the placeholder in the Guru section.
