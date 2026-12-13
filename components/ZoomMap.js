"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Minus, Maximize, Crosshair } from "lucide-react";

const BASE_W = 800, BASE_H = 500;

// Zoom/pan wrapper for 800x500-space SVG map scenes (official ER:LC
// postals map backdrop). Wheel zoom-to-cursor, drag pan, pinch,
// double-click zoom, +/−/reset buttons, and an optional follow point
// that recenters as it moves (any manual drag/wheel takes over).
// Children may be a function ({ scale, view }) => node so markers can
// keep constant screen size at any zoom (divide radii by `scale`).
export default function ZoomMap({ children, className = "", svgClassName = "", follow = null, followZoom = 3, onViewChange }) {
  const [view, setView] = useState({ x: 0, y: 0, w: BASE_W, h: BASE_H });
  const [following, setFollowing] = useState(!!follow);
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef(null);
  const pointersRef = useRef(new Map());
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const movedRef = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const followingRef = useRef(following);
  followingRef.current = following;
  const initFollowRef = useRef(!!follow);

  const clampView = useCallback((v) => {
    const minW = BASE_W / 10, maxW = BASE_W;
    const w = Math.min(maxW, Math.max(minW, Number(v.w) || BASE_W));
    const h = w * (BASE_H / BASE_W);
    const x = Math.min(BASE_W - w, Math.max(0, v.x));
    const y = Math.min(BASE_H - h, Math.max(0, v.y));
    return { x, y, w, h };
  }, []);

  const applyView = useCallback((v) => {
    const cv = clampView(v);
    viewRef.current = cv;
    setView(cv);
    if (onViewChange) onViewChange(cv);
  }, [clampView, onViewChange]);

  const centerOn = useCallback((pt, zoomW) => {
    const w = zoomW || viewRef.current.w;
    const h = w * (BASE_H / BASE_W);
    applyView({ w, x: pt.x - w / 2, y: pt.y - h / 2 });
  }, [applyView]);

  const toSvg = useCallback((clientX, clientY) => {
    const el = svgRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const v = viewRef.current;
    return { x: v.x + ((clientX - r.left) / r.width) * v.w, y: v.y + ((clientY - r.top) / r.height) * v.h };
  }, []);

  // Follow: keep the point centred (zooming to followZoom the first time).
  useEffect(() => {
    if (!follow || !following) return;
    if (initFollowRef.current) { initFollowRef.current = false; centerOn(follow, BASE_W / followZoom); }
    else centerOn(follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follow?.x, follow?.y, following, centerOn]);

  // Wheel zoom — native listener so page scroll/zoom can be prevented.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      const pt = toSvg(e.clientX, e.clientY);
      if (!pt) return;
      if (followingRef.current) setFollowing(false);
      const v = viewRef.current;
      const nw = v.w * Math.exp(e.deltaY * 0.0012);
      const ratio = nw / v.w;
      applyView({ w: nw, x: pt.x - (pt.x - v.x) * ratio, y: pt.y - (pt.y - v.y) * ratio });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [toSvg, applyView]);

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const el = svgRef.current;
    if (!el) return;
    try { el.setPointerCapture(e.pointerId); } catch {}
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      const r = el.getBoundingClientRect();
      dragRef.current = { sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y, vw: viewRef.current.w, rectW: r.width, rectH: r.height, moved: false };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const pt = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (pt) pinchRef.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: pt.x, my: pt.y, vx: viewRef.current.x, vy: viewRef.current.y, w: viewRef.current.w };
      dragRef.current = null;
    }
    setDragging(true);
  };

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const p0 = pinchRef.current;
      if (p0.d > 0 && d > 0) {
        if (followingRef.current) setFollowing(false);
        movedRef.current = true;
        const nw = p0.w * (p0.d / d);
        const ratio = nw / p0.w;
        applyView({ w: nw, x: p0.mx - (p0.mx - p0.vx) * ratio, y: p0.my - (p0.my - p0.vy) * ratio });
      }
      return;
    }
    const dr = dragRef.current;
    if (!dr) return;
    const dx = e.clientX - dr.sx, dy = e.clientY - dr.sy;
    if (!dr.moved && Math.hypot(dx, dy) < 4) return;
    dr.moved = true;
    movedRef.current = true;
    if (followingRef.current) setFollowing(false);
    const scaleX = dr.vw / dr.rectW;
    const scaleY = (dr.vw * (BASE_H / BASE_W)) / dr.rectH;
    applyView({ w: dr.vw, x: dr.vx - dx * scaleX, y: dr.vy - dy * scaleY });
  };

  const endPointer = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) { dragRef.current = null; pinchRef.current = null; setDragging(false); }
  };

  const onDoubleClick = (e) => {
    const pt = toSvg(e.clientX, e.clientY);
    if (!pt) return;
    if (followingRef.current) setFollowing(false);
    const v = viewRef.current;
    const nw = v.w / 1.8;
    const ratio = nw / v.w;
    applyView({ w: nw, x: pt.x - (pt.x - v.x) * ratio, y: pt.y - (pt.y - v.y) * ratio });
  };

  const zoomStep = (dir) => {
    if (followingRef.current) setFollowing(false);
    const v = viewRef.current;
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    const nw = v.w * (dir > 0 ? 1 / 1.5 : 1.5);
    applyView({ w: nw, x: cx - nw / 2, y: cy - (nw * (BASE_H / BASE_W)) / 2 });
  };

  const reset = () => { setFollowing(false); applyView({ x: 0, y: 0, w: BASE_W, h: BASE_H }); };

  const toggleFollow = () => {
    if (following) { setFollowing(false); return; }
    if (follow) centerOn(follow, BASE_W / followZoom);
    setFollowing(true);
  };

  const scale = BASE_W / view.w;
  const btnCls = "flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-950/85 text-zinc-200 shadow-lg backdrop-blur transition hover:bg-zinc-800 cursor-pointer";
  return (
    <div className={`relative ${className}`} onClickCapture={(e) => { if (movedRef.current) { e.preventDefault(); e.stopPropagation(); movedRef.current = false; } }}>
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        className={`block h-auto w-full touch-none select-none ${dragging ? "cursor-grabbing" : "cursor-grab"} ${svgClassName}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onDoubleClick={onDoubleClick}
      >
        {typeof children === "function" ? children({ scale, view }) : children}
      </svg>
      <div className="absolute right-2 top-2 z-10 flex flex-col gap-1.5">
        <button type="button" title="Zoom in" onClick={() => zoomStep(1)} className={btnCls}><Plus className="h-4 w-4" /></button>
        <button type="button" title="Zoom out" onClick={() => zoomStep(-1)} className={btnCls}><Minus className="h-4 w-4" /></button>
        <button type="button" title="Reset view" onClick={reset} className={btnCls}><Maximize className="h-4 w-4" /></button>
        {follow && (
          <button type="button" title={following ? "Following — click to stop" : "Follow point"} onClick={toggleFollow} className={`${btnCls} ${following ? "border-sky-400/60 bg-sky-500/30 text-sky-200" : ""}`}><Crosshair className="h-4 w-4" /></button>
        )}
      </div>
      {scale > 1.05 && <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md bg-zinc-950/80 px-2 py-0.5 text-[10px] font-bold text-zinc-300">{scale.toFixed(1)}×</div>}
    </div>
  );
}
