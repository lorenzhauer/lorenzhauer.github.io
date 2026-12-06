/* Lorenz Hauer — site behaviour
   - mobile navigation
   - animated star field background
   - procedurally drawn astro art for cards (a photo in /images, when present, is shown on top instead)
   - tabs on project pages
   - gentle scroll reveal                                                                    */
(() => {
    "use strict";
    document.documentElement.classList.add("js");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- Mobile navigation ---------- */
    const toggle = document.querySelector(".menu-toggle");
    const links = document.querySelector(".nav-links");
    if (toggle && links) {
        const setOpen = open => {
            links.classList.toggle("open", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        };
        toggle.addEventListener("click", () => setOpen(!links.classList.contains("open")));
        links.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
        document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    }

    /* ---------- Helpers ---------- */
    function mulberry32(a) {
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const TAU = Math.PI * 2;

    function dot(c, x, y, rad, col, a) {
        c.fillStyle = `rgba(${col},${a})`;
        c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    }
    function glowAt(c, x, y, rad, col, a) {
        const gr = c.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(.45, `rgba(${col},${a * .35})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = gr;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    function ellipseGlow(c, x, y, rad, tilt, pa, col, a) {
        c.save(); c.translate(x, y); c.rotate(pa); c.scale(1, tilt);
        glowAt(c, 0, 0, rad, col, a);
        c.restore();
    }
    function sprinkle(c, W, maxY, r, density) {
        const n = W * maxY / 900 * density;
        for (let i = 0; i < n; i++) {
            const s = r() < .04 ? 1.3 : .6;
            c.fillStyle = `rgba(255,255,255,${.12 + r() * .55})`;
            c.fillRect(r() * W, r() * maxY, s, s);
        }
    }
    function backdrop(c, W, H, r, top, bottom, density = 1) {
        const gr = c.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, top); gr.addColorStop(1, bottom);
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
        sprinkle(c, W, H, r, density);
    }
    function vignette(c, W, H) {
        const gr = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .6);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.45)");
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
    }
    function starBurst(c, x, y, s, col) {
        glowAt(c, x, y, s * 7, col, .5);
        dot(c, x, y, s, "255,255,255", 1);
        c.strokeStyle = `rgba(${col},.45)`; c.lineWidth = .6;
        c.beginPath();
        c.moveTo(x - s * 9, y); c.lineTo(x + s * 9, y);
        c.moveTo(x, y - s * 9); c.lineTo(x, y + s * 9);
        c.stroke();
    }
    /* mountain ridge by midpoint displacement; returns its screen points */
    function ridge(c, W, H, r, base, amp, rough, fill) {
        const n = 128, p = new Array(n + 1);
        p[0] = r() * 2 - 1; p[n] = r() * 2 - 1;
        for (let step = n; step > 1; step /= 2) {
            const half = step / 2, sc = Math.pow(step / n, rough);
            for (let i = half; i < n; i += step) p[i] = (p[i - half] + p[i + half]) / 2 + (r() * 2 - 1) * sc;
        }
        const pts = p.map((v, i) => [i / n * W, H * base - v * amp * H]);
        c.beginPath(); c.moveTo(0, H);
        pts.forEach(([x, y]) => c.lineTo(x, y));
        c.lineTo(W, H); c.closePath();
        c.fillStyle = fill; c.fill();
        return pts;
    }

    /* ---------- Art generators ---------- */
    function spiral(c, W, H, r, g, o) {
        backdrop(c, W, H, r, "#070b17", "#02040a");
        const cx = W / 2, cy = H / 2;
        const R = Math.min(W * .46, H * .47 / o.tilt);
        const k = clamp(R / 110, .45, 1.7);
        const cs = Math.cos(o.pa), sn = Math.sin(o.pa);
        const P = (x, y) => { y *= o.tilt; return [cx + x * cs - y * sn, cy + x * sn + y * cs]; };
        const r0 = R * (o.bar || .07);
        const N = clamp(Math.round(W * H / 13), 1400, 9000);

        c.globalCompositeOperation = "lighter";
        ellipseGlow(c, cx, cy, R * 1.1, o.tilt, o.pa, "110,140,215", .16);
        ellipseGlow(c, cx, cy, R * .5, o.tilt, o.pa, "255,200,150", .3);

        // smooth disk population
        for (let i = 0; i < N * .35; i++) {
            const rad = R * Math.min(1.05, -Math.log(1 - r() * .97) * .27), th = r() * TAU;
            const [x, y] = P(Math.cos(th) * rad, Math.sin(th) * rad);
            dot(c, x, y, (.35 + r() * .5) * k, "200,212,245", .05 + .1 * r());
        }
        // spiral arms
        for (let i = 0; i < N; i++) {
            const arm = i % o.arms;
            const t = Math.pow(r(), .8);
            const rad = r0 + (R * (o.ext ? o.ext[arm] : 1) - r0) * t;
            const th = Math.log(rad / r0) / o.pitch + arm * TAU / o.arms + o.spin + g() * .17;
            const sp = R * .028 * (.6 + t);
            const [x, y] = P(Math.cos(th) * rad + g() * sp, Math.sin(th) * rad + g() * sp);
            const hii = r() < o.hii * t;
            if (hii) {
                dot(c, x, y, (.8 + r() * 1.2) * k, "255,120,170", .55);
                if (r() < .35) glowAt(c, x, y, 6 * k, "255,100,160", .22);
            } else {
                dot(c, x, y, (.35 + r() * .9) * k, t < .28 ? o.core : o.arm, .1 + .25 * r());
            }
        }
        // bar
        if (o.bar) {
            for (let i = 0; i < N * .25; i++) {
                const u = g() * r0 * .55, v = g() * R * .035;
                const [x, y] = P(u * Math.cos(o.spin) - v * Math.sin(o.spin), u * Math.sin(o.spin) + v * Math.cos(o.spin));
                dot(c, x, y, (.5 + r() * .7) * k, o.core, .12 + .2 * r());
            }
        }
        // dust lanes on the inner edge of the arms
        c.globalCompositeOperation = "source-over";
        for (let i = 0; i < N * .3; i++) {
            const arm = i % o.arms, t = .12 + .78 * r();
            const rad = r0 + (R * (o.ext ? o.ext[arm] : 1) - r0) * t;
            const th = Math.log(rad / r0) / o.pitch + arm * TAU / o.arms + o.spin - .24 + g() * .05;
            const [x, y] = P(Math.cos(th) * rad, Math.sin(th) * rad);
            dot(c, x, y, (.8 + r() * 1.6) * k, "5,6,14", .12);
        }
        c.globalCompositeOperation = "lighter";
        ellipseGlow(c, cx, cy, R * .17, o.tilt, o.pa, "255,232,195", .85);
        ellipseGlow(c, cx, cy, R * .05, o.tilt, o.pa, "255,250,235", 1);
        c.globalCompositeOperation = "source-over";
        vignette(c, W, H);
    }

    function cloud(c, W, H, r, g) {
        backdrop(c, W, H, r, "#0b0714", "#040309", .8);
        const ph = r() * TAU;
        const path = s => [W * (-.05 + 1.1 * s), H * (.5 + .15 * Math.sin(s * 5 + ph) + .05 * Math.sin(s * 13 + ph * 2))];
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 70; i++) {
            const [x, y] = path(r());
            glowAt(c, x + g() * W * .03, y + g() * H * .1, H * (.12 + r() * .22), r() < .5 ? "190,60,125" : "230,110,80", .05 + .05 * r());
        }
        for (let i = 0; i < 24; i++) {
            const [x, y] = path(r());
            glowAt(c, x, y + (r() < .5 ? -1 : 1) * H * (.18 + r() * .12), H * (.15 + r() * .15), "70,150,195", .05);
        }
        // fibres
        const k = clamp(H / 220, .5, 1.6);
        for (let f = 0; f < 5; f++) {
            const dy = g() * H * .035, amp = g() * .022, fr = 8 + r() * 10, p2 = r() * TAU;
            const n = Math.round(W * 3);
            for (let i = 0; i < n; i++) {
                const s = i / n, [x, y] = path(s);
                dot(c, x, y + dy + H * amp * Math.sin(s * fr + p2) + g() * H * .006, (.45 + r() * .8) * k,
                    f % 2 ? "255,170,140" : "255,120,170", .09 + .12 * r());
            }
        }
        for (let i = 0; i < 9; i++) {
            const [x, y] = path(.1 + r() * .8);
            glowAt(c, x, y, H * (.03 + r() * .04), "255,200,170", .45);
        }
        c.globalCompositeOperation = "source-over";
        for (let i = 0; i < 40; i++) {
            const [x, y] = path(r());
            glowAt(c, x + g() * W * .02, y + g() * H * .1, H * (.04 + r() * .08), "4,3,10", .35);
        }
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 7; i++) {
            const [x, y] = path(r());
            starBurst(c, x + g() * W * .03, y + g() * H * .06, (1 + r() * 1.4) * k, "210,225,255");
        }
        c.globalCompositeOperation = "source-over";
        vignette(c, W, H);
    }

    function milkyway(c, W, H, r, g) {
        backdrop(c, W, H, r, "#0a1124", "#060a14", 1.5);
        const ang = -.5, cx = W * .5, cy = H * .42, ca = Math.cos(ang), sa = Math.sin(ang);
        const B = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
        const L = Math.hypot(W, H) * .6, wid = Math.min(W, H) * .13;
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 40; i++) {
            const [x, y] = B((r() * 2 - 1) * L, g() * wid * .5);
            glowAt(c, x, y, wid * (1 + r() * 1.5), r() < .3 ? "255,200,150" : "150,170,230", .05);
        }
        { const [x, y] = B(L * .2, 0); glowAt(c, x, y, wid * 3, "255,205,160", .14); }
        const N = clamp(Math.round(W * H / 6), 2000, 14000);
        for (let i = 0; i < N; i++) {
            const u = (r() * 2 - 1) * L;
            const [x, y] = B(u, g() * wid * (.6 + .4 * Math.abs(Math.sin(u / L * 3))));
            c.fillStyle = `rgba(${r() < .2 ? "255,220,190" : "225,232,255"},${.15 + .4 * r()})`;
            const s = r() < .03 ? 1.4 : .7;
            c.fillRect(x, y, s, s);
        }
        c.globalCompositeOperation = "source-over";
        for (let i = 0; i < 120; i++) {
            const u = (r() * 2 - 1) * L * .8;
            const [x, y] = B(u, Math.sin(u / L * 4) * wid * .25 + g() * wid * .12);
            glowAt(c, x, y, wid * (.15 + r() * .25), "5,7,16", .28);
        }
        ridge(c, W, H, r, .9, .06, .9, "#02040a");
    }

    function travel(c, W, H, r) {
        const gr = c.createLinearGradient(0, 0, 0, H * .7);
        gr.addColorStop(0, "#0c1838"); gr.addColorStop(.5, "#46386a"); gr.addColorStop(.85, "#d08669"); gr.addColorStop(1, "#f0c08a");
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
        sprinkle(c, W, H * .3, r, .7);
        const sx = W * .66, sy = H * .6;
        c.globalCompositeOperation = "lighter";
        glowAt(c, sx, sy, H * .55, "255,180,120", .45);
        c.globalCompositeOperation = "source-over";
        dot(c, sx, sy, H * .06, "255,228,185", 1);
        ridge(c, W, H, r, .665, .05, 1, "rgba(52,38,72,.92)");
        const sg = c.createLinearGradient(0, H * .68, 0, H);
        sg.addColorStop(0, "#584768"); sg.addColorStop(1, "#0a1020");
        c.fillStyle = sg; c.fillRect(0, H * .68, W, H * .32);
        for (let i = 0; i < 60; i++) {
            const y = H * (.69 + Math.pow(r(), 1.5) * .3);
            const w = W * .16 * (1 - (y / H - .68) / .34) * (.3 + r());
            c.fillStyle = `rgba(255,205,150,${.15 + .3 * r()})`;
            c.fillRect(sx - w / 2 + (r() - .5) * W * .05, y, w, 1);
        }
        // dashed journey arc
        const a = [W * .12, H * .5], b = [W * .88, H * .3], m = [W * .45, H * .02];
        c.setLineDash([3, 6]); c.lineWidth = 1.2; c.strokeStyle = "rgba(255,255,255,.65)";
        c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); c.stroke(); c.setLineDash([]);
        dot(c, ...a, 3, "255,255,255", .9);
        dot(c, ...b, 4, "227,196,138", 1);
        glowAt(c, ...b, 14, "227,196,138", .5);
        vignette(c, W, H);
    }

    function hiking(c, W, H, r) {
        const gr = c.createLinearGradient(0, 0, 0, H * .75);
        gr.addColorStop(0, "#0a1430"); gr.addColorStop(.6, "#2c3a64"); gr.addColorStop(1, "#c98a76");
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
        sprinkle(c, W, H * .4, r, .9);
        glowAt(c, W * .3, H * .62, H * .5, "255,170,140", .25);
        const layers = [[.5, .2, "#3b4670"], [.62, .17, "#29335a"], [.74, .15, "#19213f"], [.88, .1, "#0b1126"]];
        let peakPts;
        layers.forEach(([base, amp, col], i) => {
            const pts = ridge(c, W, H, r, base, amp, .85, col);
            if (i === 2) peakPts = pts;
        });
        // trail to the highest point of the third ridge
        const inner = peakPts.slice(16, 112);
        const peak = inner.reduce((m, p) => (p[1] < m[1] ? p : m), inner[0]);
        const start = [W * .42, H * 1.02];
        c.setLineDash([2, 5]); c.lineWidth = 1.4; c.strokeStyle = "rgba(227,196,138,.85)";
        c.beginPath(); c.moveTo(...start);
        const steps = 6;
        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const x = start[0] + (peak[0] - start[0]) * t + (i < steps ? (i % 2 ? 1 : -1) * W * .06 * (1 - t) : 0);
            const y = start[1] + (peak[1] - start[1]) * t;
            c.lineTo(x, y);
        }
        c.stroke(); c.setLineDash([]);
        glowAt(c, peak[0], peak[1], 14, "227,196,138", .6);
        dot(c, peak[0], peak[1], 2.6, "255,236,200", 1);
        vignette(c, W, H);
    }

    const ART = {
        ngc4254: (c, W, H, r, g) => spiral(c, W, H, r, g, { arms: 3, tilt: .84, pa: -.5, pitch: .3, spin: .4, hii: .12, ext: [1.08, .92, .8], core: "255,214,160", arm: "150,190,255" }),
        m83: (c, W, H, r, g) => spiral(c, W, H, r, g, { arms: 2, tilt: .9, pa: .35, pitch: .26, spin: 1.1, bar: .26, hii: .16, core: "255,220,172", arm: "170,200,255" }),
        orion: cloud,
        milkyway,
        travel,
        hiking
    };

    function drawArt(canvas) {
        const draw = ART[canvas.dataset.art];
        if (!draw) return;
        const rect = canvas.getBoundingClientRect();
        const W = Math.round(rect.width), H = Math.round(rect.height);
        if (W < 2 || H < 2) return;
        if (canvas._size === W + "x" + H) return;
        canvas._size = W + "x" + H;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr; canvas.height = H * dpr;
        const c = canvas.getContext("2d");
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const r = mulberry32(+canvas.dataset.seed || 1);
        const g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); };
        draw(c, W, H, r, g);
    }
    const artCanvases = document.querySelectorAll("canvas[data-art]");
    if (artCanvases.length) {
        const pending = new Set();
        let raf = 0;
        const flush = () => { raf = 0; pending.forEach(drawArt); pending.clear(); };
        const ro = new ResizeObserver(entries => {
            entries.forEach(e => pending.add(e.target));
            if (!raf) raf = requestAnimationFrame(flush);
        });
        artCanvases.forEach(cv => ro.observe(cv));
    }

    /* ---------- Star field background ---------- */
    const sky = document.createElement("canvas");
    sky.id = "stars";
    sky.setAttribute("aria-hidden", "true");
    document.body.prepend(sky);
    {
        const ctx = sky.getContext("2d");
        let stars = [], meteor = null, W = 0, H = 0;
        const draw = time => {
            ctx.clearRect(0, 0, W, H);
            for (const s of stars) {
                const tw = reduceMotion ? 1 : .6 + .4 * Math.sin(s.t + time * .001 * s.v);
                ctx.fillStyle = `rgba(${s.c},${s.a * tw})`;
                ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, TAU); ctx.fill();
            }
            if (!reduceMotion) {
                if (!meteor && Math.random() < .0025) {
                    meteor = { x: Math.random() * W * .8 + W * .2, y: Math.random() * H * .4, life: 0 };
                }
                if (meteor) {
                    meteor.life += 1;
                    const p = meteor.life / 50, len = 120;
                    const x = meteor.x - p * 340, y = meteor.y + p * 170;
                    const gr = ctx.createLinearGradient(x, y, x + len, y - len / 2);
                    gr.addColorStop(0, `rgba(255,255,255,${.75 * (1 - p)})`);
                    gr.addColorStop(1, "rgba(255,255,255,0)");
                    ctx.strokeStyle = gr; ctx.lineWidth = 1.2;
                    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y - len / 2); ctx.stroke();
                    if (p >= 1) meteor = null;
                }
            }
        };
        const resize = () => {
            // ignore small height changes (mobile address bar) to avoid re-shuffling the stars
            if (window.innerWidth === W && Math.abs(window.innerHeight - H) < 120 && stars.length) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = window.innerWidth; H = window.innerHeight;
            sky.width = W * dpr; sky.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const r = mulberry32(42), n = Math.round(W * H / 5200);
            stars = Array.from({ length: n }, () => ({
                x: r() * W, y: r() * H,
                s: Math.pow(r(), 3) * 1.3 + .3,
                a: .2 + r() * .6,
                t: r() * TAU, v: .4 + r() * 1.4,
                c: r() < .12 ? "255,222,175" : r() < .3 ? "175,200,255" : "255,255,255"
            }));
            if (reduceMotion) draw(0);
        };
        resize();
        window.addEventListener("resize", resize);
        if (!reduceMotion) {
            const loop = t => { if (!document.hidden) draw(t); requestAnimationFrame(loop); };
            requestAnimationFrame(loop);
        }
    }

    /* ---------- Tabs (project pages) ---------- */
    document.querySelectorAll("[data-tabs]").forEach(root => {
        const list = root.querySelector('[role="tablist"]');
        const tabs = [...list.querySelectorAll('[role="tab"]')];
        const panels = tabs.map(t => document.getElementById(t.getAttribute("aria-controls")));
        list.hidden = false;

        const select = (i, { focus = false, scroll = false, updateHash = false } = {}) => {
            tabs.forEach((t, j) => {
                const on = i === j;
                t.setAttribute("aria-selected", String(on));
                t.tabIndex = on ? 0 : -1;
                panels[j].hidden = !on;
            });
            if (focus) tabs[i].focus();
            list.scrollTo({ left: tabs[i].offsetLeft - 16, behavior: "smooth" });
            if (updateHash) history.replaceState(null, "", "#" + panels[i].id);
            if (scroll) {
                const top = root.getBoundingClientRect().top + window.scrollY - 70;
                if (window.scrollY > top) window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
            }
        };
        tabs.forEach((t, i) => {
            t.addEventListener("click", () => select(i, { scroll: true, updateHash: true }));
            t.addEventListener("keydown", e => {
                const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
                if (e.key in map) {
                    e.preventDefault();
                    select((map[e.key] + tabs.length) % tabs.length, { focus: true, updateHash: true });
                }
            });
        });
        panels.forEach((p, i) => {
            if (i === panels.length - 1) return;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panel-next";
            btn.innerHTML = `Next: ${tabs[i + 1].textContent} <span aria-hidden="true">→</span>`;
            btn.addEventListener("click", () => select(i + 1, { scroll: true, updateHash: true }));
            p.appendChild(btn);
        });
        const fromHash = panels.findIndex(p => "#" + p.id === location.hash);
        select(fromHash >= 0 ? fromHash : 0);
    });

    /* ---------- Scroll reveal ---------- */
    if (!reduceMotion && "IntersectionObserver" in window) {
        const items = document.querySelectorAll("main .card, main .page-head > *, .hero-grid > *, .quote-block, .site-footer .card");
        const io = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
            });
        }, { rootMargin: "0px 0px -6% 0px" });
        items.forEach(el => {
            el.classList.add("reveal");
            const idx = [...el.parentElement.children].indexOf(el);
            el.style.setProperty("--d", `${Math.min(idx, 5) * 70}ms`);
            io.observe(el);
        });
    }
})();
