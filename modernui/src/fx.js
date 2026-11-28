(() => {
  "use strict";

  const RT = (window.RT = window.RT || {});
  const el = RT.el;
  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  let ambientNode = null;
  let orbAnims = [];
  let warnedAnimeMissing = false;
  let loggedInit = false;
  let loggedReducedMotion = false;

  const isSystemReducedMotion = () => Boolean(reducedMotionQuery?.matches);
  const canAnimate = () => {
    if (RT.state.animations === false || (isSystemReducedMotion() && !RT.state.forceAnimations)) return false;
    if (document.documentElement.classList.contains("rt-classic")) return false;
    if (!window.anime?.animate) {
      if (!warnedAnimeMissing) {
        RT.warn("[RT.fx] window.anime missing");
        warnedAnimeMissing = true;
      }
      return false;
    }
    return true;
  };

  const stopAmbient = () => {
    orbAnims.forEach((animation) => {
      try {
        animation.pause();
        animation.revert?.();
      } catch (_) { /* animation may already be disposed */ }
    });
    orbAnims = [];
    ambientNode?.remove();
    ambientNode = null;
  };

  const startAmbient = () => {
    if (RT.state.animations === false || document.documentElement.classList.contains("rt-classic") || !el || !document.body) {
      stopAmbient();
      return;
    }
    if (!ambientNode) {
      ambientNode = el(
        "div",
        { id: "rt-ambient-bg", className: "rt-ambient-bg", "aria-hidden": "true" },
        el("div", { className: "rt-orb is-1" }),
        el("div", { className: "rt-orb is-2" }),
        el("div", { className: "rt-orb is-3" })
      );
      document.body.prepend(ambientNode);
    }

    if (!loggedInit) {
      RT.log("[RT.fx] initAmbient:", {
        hasAnime: !!window.anime,
        hasAnimate: typeof window.anime?.animate === "function",
        orbCount: ambientNode.children.length
      });
      loggedInit = true;
    }

    if (isSystemReducedMotion() && !RT.state.forceAnimations) {
      orbAnims.forEach((animation) => {
        try { animation.pause(); animation.revert?.(); } catch (_) { /* ignore disposed animation */ }
      });
      orbAnims = [];
      if (!loggedReducedMotion) {
        RT.log("[RT.fx] Animacje wstrzymane przez systemowe prefers-reduced-motion");
        loggedReducedMotion = true;
      }
      return;
    }

    if (!window.anime?.animate) {
      if (!warnedAnimeMissing) {
        RT.warn("[RT.fx] window.anime missing");
        warnedAnimeMissing = true;
      }
      return;
    }
    if (orbAnims.length) return;

    const { animate } = window.anime;
    orbAnims = [
      animate(ambientNode.querySelector(".rt-orb.is-1"), {
        x: [-50, 140], y: [-40, 80], scale: [1, 1.22],
        duration: 12000, ease: "inOutSine", alternate: true, loop: true
      }),
      animate(ambientNode.querySelector(".rt-orb.is-2"), {
        x: [90, -130], y: [60, -70], scale: [1.1, 0.88],
        duration: 15000, ease: "inOutSine", alternate: true, loop: true
      }),
      animate(ambientNode.querySelector(".rt-orb.is-3"), {
        x: [-70, 90], y: [40, -60], scale: [0.95, 1.18],
        duration: 18000, ease: "inOutSine", alternate: true, loop: true
      })
    ];
  };

  const animateCards = (container) => {
    if (!container || !canAnimate()) return;
    const { animate, stagger } = window.anime;
    const cards = Array.from(container.querySelectorAll(".rt-card")).slice(0, 24);
    if (!cards.length) return;

    animate(cards, {
      opacity: { from: 0, to: 1 },
      y: { from: 22, to: 0 },
      scale: { from: 0.96, to: 1 },
      duration: 480,
      delay: stagger ? stagger(30) : 0,
      ease: "outCubic",
      onComplete: () => {
        cards.forEach((card) => {
          card.style.removeProperty("transform");
          card.style.removeProperty("opacity");
        });
      }
    });
  };

  const setEnabled = (enabled, { force = false } = {}) => {
    RT.state.animations = Boolean(enabled);
    RT.state.forceAnimations = Boolean(enabled && force);
    RT.saveState();
    if (RT.state.animations) startAmbient();
    else stopAmbient();
  };

  document.addEventListener("visibilitychange", () => {
    orbAnims.forEach((animation) => {
      try { document.hidden ? animation.pause() : animation.play(); } catch (_) { /* ignore disposed animation */ }
    });
  });

  reducedMotionQuery?.addEventListener?.("change", startAmbient);

  RT.fx = { initAmbient: startAmbient, stopAmbient, animateCards, setEnabled, canAnimate, isSystemReducedMotion };
})();
