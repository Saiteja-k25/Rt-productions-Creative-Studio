# RT Productions website

The website of **RT Productions**, a marketing studio in Madhapur, Hyderabad, founded by Rohan Thatipally. RT plans, shoots and grows brands on social media. The site tells that story as one scroll-driven 3D film, with five pages around it.

## What's on the site

**Home** opens with a brushstroke loader, then hands you the camera. The RT logo stands in 3D on a reflective floor, and your scroll moves you through the studio's story. A white studio wall rises for the light chapters, and client work circles the logo on a spiral.

| Page | What you see |
| --- | --- |
| Studio | The studio's manifesto, lit word by word as you scroll |
| Founder | Rohan Thatipally's card |
| Process | Think, Shoot, Post, Grow: each word fills in from left to right as you reach it |
| Services | The services in giant type; the one in the middle of the screen lights up |
| Contact | "Let's build your ___" with a red word that keeps changing, and a short brief form below it |

A dial menu opens from any page, and a red brush stroke wipes the screen on every page change. The whole site uses only the three colours of RT's logo: black, white and red.

## How we built it

1. **Study.** We took the reference site apart frame by frame: its scroll structure, camera moves and chapter rhythm.
2. **Story.** We wrote a storyboard around how RT works (think, shoot, post, grow) and agreed on the plan before writing any code.
3. **The logo in 3D.** We modelled the RT mark in Blender with rounded lacquer bevels and exported it as a glTF model of about 22k triangles.
4. **Build.** Astro renders each page as static HTML. On Home the page works as a fixed stage: one scroll-driven timeline moves the camera, the lights and the text together.
5. **Motion.** GSAP runs the animation. Lenis smooths the scroll on GSAP's clock, so the 3D scene and the text update on the same frame.
6. **QA.** We reviewed every page on desktop, on a 390 px phone and with reduced motion turned on. We measured load time, frame rate, accessibility (axe) and keyboard focus, then fixed what we found.

We wrote the code with [Claude Code](https://claude.com/claude-code) as a pair programmer.

## Tech stack

| Part | Tool |
| --- | --- |
| Framework | [Astro 5](https://astro.build), static pages with little JavaScript |
| 3D | [Three.js](https://threejs.org), with the RT mark modelled in [Blender](https://www.blender.org) and loaded as glTF |
| Animation | [GSAP](https://gsap.com) |
| Smooth scroll | [Lenis](https://lenis.darkroom.engineering), running on GSAP's ticker |
| Type | Anybody (variable), Switzer, JetBrains Mono |
| Icons | [Lucide](https://lucide.dev) |
| Brief form | [Netlify Forms](https://docs.netlify.com/manage/forms/setup/), which stores each brief and emails it to the studio |
| Language | TypeScript |

The site respects your system's reduced-motion setting and turns smooth scrolling off when you ask for less motion.

## Run it locally

You need Node.js 20 or 22.

```sh
cd site
npm install
npm run dev       # http://localhost:4321
npm run build     # builds the static site into site/dist
npm run preview   # serves the build
```

## Project structure

```text
.
├── Logo/                RT logo source files (PNG, SVG marks and lockups)
└── site/                the website (Astro)
    ├── public/          fonts, the 3D model, images, favicon
    └── src/
        ├── components/  header, dial menu, page wipe, brief form, footer
        ├── data/        contact details, menu, services, process steps
        ├── layouts/     the shared page shell
        ├── pages/       Home, Studio, Founder, Process, Services, Contact
        ├── scripts/     3D stage, scroll film, page motion
        └── styles/      global CSS
```

## Reference

The scroll-world idea and chapter rhythm take their cue from [ALCHE](https://alche.studio)'s studio website. We studied it for structure only; the logo, 3D model, type, copy and code here are RT's own.

## Rights

The RT Productions name, logo, photos and copy belong to RT Productions. All rights reserved.

---

Designed and developed by **[Kurapati Saiteja](https://github.com/Saiteja-k25)**.
