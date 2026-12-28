import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Target,
  Trophy,
  Users,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import "./landing.css";

const stops = [
  {
    id: "begin",
    eyebrow: "A quieter kind of momentum",
    title: (
      <>
        Make room
        <br />
        for <em>focus.</em>
      </>
    ),
    facts: [
      "A personal daily target, set in hours.",
      "Start with a Focus timer or a Pomodoro round.",
      "See your progress build, one session at a time.",
    ],
  },
  {
    id: "rhythm",
    eyebrow: "Find your own rhythm",
    title: (
      <>
        One session.
        <br />
        Then <em>another.</em>
      </>
    ),
    facts: [
      "Choose a Focus timer or a Pomodoro.",
      "Set Pomodoro rounds to suit your day.",
      "Let the final round fit the time left in your daily goal.",
    ],
  },
  {
    id: "progress",
    eyebrow: "Small steps, made visible",
    title: (
      <>
        See the hours
        <br />
        <em>take shape.</em>
      </>
    ),
    facts: [
      "Track focus by the hour.",
      "Read daily and weekly progress at a glance.",
      "Your group’s daily rankings follow along in real time.",
    ],
  },
  {
    id: "together",
    eyebrow: "Good company for the long haul",
    title: (
      <>
        A little
        <br />
        <em>togetherness.</em>
      </>
    ),
    facts: [
      "Make a private study group with friends.",
      "Share updates in group chat.",
      "Compare daily and weekly focus time.",
    ],
  },
  {
    id: "grove",
    eyebrow: "The work adds up",
    title: (
      <>
        Keep showing up.
        <br />
        Watch it <em>grow.</em>
      </>
    ),
    facts: [
      "Your sessions add up to meaningful progress.",
      "Build a rhythm that fits your real life.",
      "Come back tomorrow and grow a little more.",
    ],
  },
];

function GroveScene({ progress }) {
  const host = useRef(null),
    progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer,
      frame,
      observer,
      disposed = false;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      element.dataset.fallback = "true";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(element.clientWidth, element.clientHeight);
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      element.clientWidth / element.clientHeight,
      0.1,
      100,
    );
    camera.position.set(0, 0, 8.4);
    scene.add(new THREE.HemisphereLight(0xf6f8f3, 0x163f2e, 2.0));
    const key = new THREE.DirectionalLight(0xffe6ad, 3.2);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const fill = new THREE.PointLight(0xffbe38, 28, 12);
    fill.position.set(3, 2.5, 4);
    scene.add(fill);
    const world = new THREE.Group();
    scene.add(world);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 56, 40),
      new THREE.MeshPhysicalMaterial({
        color: 0x205d42,
        roughness: 0.48,
        metalness: 0.08,
        clearcoat: 0.5,
      }),
    );
    planet.position.set(0, -0.22, -0.5);
    world.add(planet);
    const land = new THREE.Group();
    world.add(land);
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x2e7651,
      roughness: 0.68,
    });
    for (let i = 0; i < 4; i++) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), hillMat);
      hill.scale.set(0.78 + i * 0.24, 0.19 + i * 0.055, 0.33);
      hill.position.set(-1.05 + i * 0.7, -0.05 - i * 0.035, 0.98 - i * 0.035);
      land.add(hill);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.26, 7);
    const leafGeo = new THREE.ConeGeometry(0.15, 0.43, 7);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x755438,
      roughness: 0.9,
    });
    const leafMats = [0x163f2e, 0x205d42, 0x559363, 0x87ad68].map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.65 }),
    );
    const trees = new THREE.Group();
    world.add(trees);
    const trunks = leafMats.map(
      () => new THREE.InstancedMesh(trunkGeo, trunkMat, 48),
    );
    const crowns = leafMats.map(
      (mat) => new THREE.InstancedMesh(leafGeo, mat, 48),
    );
    trunks.forEach((x) => {
      x.count = 0;
      trees.add(x);
    });
    crowns.forEach((x) => {
      x.count = 0;
      trees.add(x);
    });
    const dummy = new THREE.Object3D();
    let counts = leafMats.map(() => 0);
    for (let i = 0; i < 42; i++) {
      const x = -1.38 + (i % 14) * 0.205,
        z = 0.9 + Math.sin(i * 1.7) * 0.18;
      const y = -0.02 + Math.sin(i * 0.63) * 0.13;
      const type = (i * 7 + (i % 3)) % 4,
        scale = 0.7 + ((i * 13) % 7) * 0.085;
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(scale);
      dummy.rotation.y = i * 1.9;
      dummy.updateMatrix();
      trunks[type].setMatrixAt(counts[type], dummy.matrix);
      dummy.position.y += 0.27 * scale;
      dummy.updateMatrix();
      crowns[type].setMatrixAt(counts[type], dummy.matrix);
      counts[type]++;
    }
    counts.forEach((n, i) => {
      trunks[i].count = n;
      crowns[i].count = n;
      trunks[i].instanceMatrix.needsUpdate = true;
      crowns[i].instanceMatrix.needsUpdate = true;
    });
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 28, 28),
      new THREE.MeshBasicMaterial({ color: 0xffbe38 }),
    );
    sun.position.set(1.5, 1.0, 1.3);
    world.add(sun);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffbe38,
      transparent: true,
      opacity: 0.75,
    });
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.012, 8, 160),
      ringMat,
    );
    orbit.rotation.set(0.8, 0.18, -0.2);
    world.add(orbit);
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(2.48, 0.008, 8, 180, Math.PI * 1.25),
      new THREE.MeshBasicMaterial({
        color: 0xe9f3e7,
        transparent: true,
        opacity: 0.42,
      }),
    );
    arc.rotation.set(1.1, 0.35, 0.1);
    world.add(arc);
    const minis = new THREE.Group();
    world.add(minis);
    const miniMaterial = new THREE.MeshStandardMaterial({
      color: 0xffbe38,
      roughness: 0.45,
    });
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 20, 20),
        miniMaterial,
      );
      const a = i * 2.094;
      orb.position.set(Math.cos(a) * 2.55, Math.sin(a) * 1.45, 0.4);
      minis.add(orb);
    }
    const motes = new THREE.BufferGeometry(),
      positions = [];
    for (let i = 0; i < 150; i++) {
      const a = i * 2.4,
        r = 1.9 + (i % 16) * 0.045;
      positions.push(
        Math.cos(a) * r,
        Math.sin(a * 1.7) * 1.45,
        Math.sin(a) * 0.68,
      );
    }
    motes.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    const stars = new THREE.Points(
      motes,
      new THREE.PointsMaterial({
        color: 0xffe4a0,
        size: 0.025,
        transparent: true,
        opacity: 0.65,
      }),
    );
    world.add(stars);
    const smooth = (t) => {
      t = Math.max(0, Math.min(1, t));
      return t * t * (3 - 2 * t);
    };
    const draw = () => {
      if (disposed) return;
      frame = requestAnimationFrame(draw);
      const p = progressRef.current;
      const intro = smooth((p - 0.01) / 0.22);
      const grove = smooth((p - 0.1) / 0.36);
      const friends = smooth((p - 0.53) / 0.3);
      world.scale.setScalar(0.63 + intro * 0.38);
      world.rotation.y = -0.14 + p * 0.72;
      world.rotation.x = 0.08 + Math.sin(p * 6) * 0.035;
      trees.scale.setScalar(0.02 + grove * 0.98);
      land.scale.setScalar(0.1 + grove * 0.9);
      orbit.rotation.z = -0.2 - p * 1.2;
      orbit.material.opacity = 0.14 + intro * 0.65;
      arc.rotation.z = 0.1 + p * 0.9;
      arc.material.opacity = 0.1 + intro * 0.36;
      minis.scale.setScalar(0.06 + friends * 0.96);
      sun.scale.setScalar(0.15 + smooth((p - 0.05) / 0.22) * 0.9);
      stars.rotation.y = p * 0.18;
      stars.material.opacity = 0.22 + intro * 0.42;
      renderer.render(scene, camera);
    };
    draw();
    observer = new ResizeObserver(() => {
      if (!element.clientWidth) return;
      renderer.setSize(element.clientWidth, element.clientHeight);
      camera.aspect = element.clientWidth / element.clientHeight;
      camera.updateProjectionMatrix();
    });
    observer.observe(element);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return <div className="grove-scene" ref={host} aria-hidden="true" />;
}

export default function LandingPage() {
  const story = useRef(null);
  const [progress, setProgress] = useState(0);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    let queued = false;
    const read = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const el = story.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const range = Math.max(1, el.offsetHeight - innerHeight);
        setProgress(Math.max(0, Math.min(1, -rect.top / range)));
      });
    };
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    read();
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
      },
      { threshold: 0.18, rootMargin: "-8% 0px -12%" },
    );
    const sections = document.querySelectorAll(".story-stop");
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  const close = () => setMenu(false);
  return (
    <div className="landing">
      <div
        className="landing-backdrop"
        style={{ transform: `scale(1.08) translateY(${progress * -3}%)` }}
      />
      <GroveScene progress={progress} />
      <header className="landing-nav">
        <a className="landing-brand" href="#top">
          <img src="/grove.svg" />
          FocusGrove
        </a>
        <nav className={menu ? "landing-links is-open" : "landing-links"}>
          <a href="#rhythm" onClick={close}>
            The rhythm
          </a>
          <a href="#progress" onClick={close}>
            Your progress
          </a>
          <a href="#together" onClick={close}>
            Study together
          </a>
          <a className="landing-signin" href="/app/" onClick={close}>
            Sign in <ArrowRight size={16} />
          </a>
        </nav>
        <button
          className="landing-menu"
          onClick={() => setMenu(!menu)}
          aria-label={menu ? "Close navigation" : "Open navigation"}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <main ref={story} className="landing-story" id="top">
        <section className="story-stop story-hero" id="begin">
          <div className="story-copy">
            <div className="story-eyebrow">
              <span /> A more intentional way to study
            </div>
            <h1>
              Make room
              <br />
              for <em>focus.</em>
            </h1>
            <p className="story-intro">
              A little structure for your study hours. A little momentum for
              everything you want to learn.
            </p>
            <a href="/app/" className="story-cta">
              Start your next session <ArrowRight size={18} />
            </a>
            <a className="scroll-invite" href="#rhythm">
              <ArrowDown size={15} /> Scroll to see it grow
            </a>
          </div>
          <span className="scene-caption">01 / THE FIRST MOMENT</span>
        </section>
        {stops.slice(1).map((stop, i) => (
          <section
            className={`story-stop ${i === 3 ? "story-climax" : ""}`}
            id={stop.id}
            key={stop.id}
          >
            <div className="story-copy">
              <div className="story-eyebrow">
                <span /> {stop.eyebrow}
              </div>
              <h2>{stop.title}</h2>
              <ul>
                {stop.facts.map((f) => (
                  <li key={f}>
                    <Check size={16} />
                    {f}
                  </li>
                ))}
              </ul>
              {i === 3 && (
                <a href="/app/" className="story-cta">
                  Find your focus <ArrowRight size={18} />
                </a>
              )}
            </div>
            <span className="scene-caption">
              0{i + 2} / {i === 3 ? "WHAT GROWS" : stop.eyebrow.toUpperCase()}
            </span>
          </section>
        ))}
        <section className="story-end" id="get-started">
          <div className="story-eyebrow">
            <span /> Begin where you are
          </div>
          <h2>
            Your time is
            <br />
            ready to <em>grow.</em>
          </h2>
          <p>Set a goal. Find your rhythm. Make progress with your people.</p>
          <a href="/app/" className="story-cta">
            Open FocusGrove <ArrowRight size={18} />
          </a>
          <a href="/download/" className="get-desktop">
            Get the desktop app <ChevronRight size={15} />
          </a>
        </section>
      </main>
      <footer className="landing-footer">
        <a className="landing-brand" href="#top">
          <img src="/grove.svg" />
          FocusGrove
        </a>
        <span>Small sessions. Steady growth.</span>
        <a href="/download/">Downloads</a>
      </footer>
      <div className="story-progress" aria-hidden="true">
        <span style={{ transform: `scaleY(${progress})` }} />
      </div>
    </div>
  );
}
