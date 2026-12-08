import { useEffect, useRef, type RefObject } from "react";
import { media } from "@/lib/theme/scales";
import type { SceneState } from "./types";
import {
  createFieldState,
  stepField,
  type FieldRenderer,
  type MouseState,
} from "./lib/field";
import { createCanvas2DRenderer } from "./lib/canvas2d";
import { createWebGLRenderer } from "./lib/webgl";
import { canvas as canvasClass } from "./VectorField.css";

// Owns the canvas and the rAF loop. Reads the live scene from a ref so prop
// changes never restart the loop. Desktop draws with WebGL (3D flowers);
// phones, and any browser where WebGL is missing or its context is lost, draw
// the same field with Canvas 2D. The canvas is created here rather than in
// the markup because a canvas that once held a WebGL context can never give
// a 2D one, so falling back means a fresh element. It sizes to its host
// through a ResizeObserver, and the loop pauses while the field is out of view.
export function useCanvas(sceneRef: RefObject<SceneState>) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const field = createFieldState();
    const mouse: MouseState = { sx: -9999, sy: -9999, active: false };
    const view = { W: 1, H: 1, dpr: 1 };
    const current = {
      canvas: null as HTMLCanvasElement | null,
      renderer: null as FieldRenderer | null,
      shown: false,
    };

    const measure = () => {
      const rect = host.getBoundingClientRect();
      view.dpr = Math.min(window.devicePixelRatio || 1, 2);
      view.W = Math.max(1, Math.floor(rect.width));
      view.H = Math.max(1, Math.floor(rect.height));
    };

    const attach = (
      make: (canvas: HTMLCanvasElement) => FieldRenderer | null,
      fadeIn: boolean,
    ): boolean => {
      const canvas = document.createElement("canvas");
      canvas.className = canvasClass;
      const renderer = make(canvas);
      if (!renderer) return false;
      current.renderer?.dispose();
      current.canvas?.remove();
      host.append(canvas);
      if (fadeIn) {
        // Commit the transparent starting style, so setting opacity on the
        // first drawn frame transitions instead of jumping.
        void getComputedStyle(canvas).opacity;
      } else {
        canvas.style.opacity = "1";
      }
      renderer.resize(view.W, view.H, view.dpr);
      current.canvas = canvas;
      current.renderer = renderer;
      current.shown = !fadeIn;
      return true;
    };

    measure();
    const fallBackTo2D = () => {
      attach(createCanvas2DRenderer, false);
    };
    const wantsWebGL = !window.matchMedia(media.mobile).matches;
    if (
      !wantsWebGL ||
      !attach((c) => createWebGLRenderer(c, fallBackTo2D), true)
    ) {
      attach(createCanvas2DRenderer, true);
    }

    const ro = new ResizeObserver(() => {
      measure();
      current.renderer?.resize(view.W, view.H, view.dpr);
    });
    ro.observe(host);

    const onMove = (e: MouseEvent) => {
      const rect = host.getBoundingClientRect();
      mouse.sx = e.clientX - rect.left;
      mouse.sy = e.clientY - rect.top;
      mouse.active =
        mouse.sx >= 0 &&
        mouse.sy >= 0 &&
        mouse.sx <= rect.width &&
        mouse.sy <= rect.height;
    };
    const onLeave = () => {
      mouse.active = false;
    };
    host.addEventListener("mousemove", onMove);
    host.addEventListener("mouseleave", onLeave);

    let raf = 0;
    let inView = true;
    const tick = () => {
      raf = 0;
      const { canvas, renderer } = current;
      if (!inView || !canvas || !renderer) return;
      const scene = sceneRef.current;
      if (scene) {
        renderer.draw(
          scene,
          stepField(view.W, view.H, scene, mouse, field),
          field,
        );
        if (!current.shown) {
          current.shown = true;
          canvas.style.opacity = "1";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(host);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("mousemove", onMove);
      host.removeEventListener("mouseleave", onLeave);
      current.renderer?.dispose();
      current.canvas?.remove();
    };
  }, [sceneRef]);

  return { hostRef };
}
