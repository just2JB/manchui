import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoCloseOutline } from "react-icons/io5";
import { loadAvatarSource, renderAvatar } from "../../utils/avatarImage";
import "./AvatarCropper.css";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const KEY_MOVE_PX = 12;
const KEY_ZOOM_STEP = 0.15;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * 프로필 사진 위치·크기 맞추기 창.
 * 동그란 틀 안에서: 끌어서 위치, 두 손가락·휠·막대로 크기. 키보드: 방향키 이동, +/- 크기.
 * onConfirm(blob) 은 256px 로 잘라 낸 사진을 받는다 (올리는 중이면 busy 로 버튼을 막는다).
 */
export default function AvatarCropper({ file, busy = false, onCancel, onConfirm, onError }) {
  const viewportRef = useRef(null);
  const [source, setSource] = useState(null); // { image, url }
  const [viewport, setViewport] = useState(0);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  // 바뀌어도 사진을 다시 열거나 포커스를 옮기지 않게 최신 값만 ref 로 들고 있는다
  const latest = useRef({ busy, onCancel, onError });
  latest.current = { busy, onCancel, onError };

  // 사진 열기
  useEffect(() => {
    let alive = true;
    let opened = null;
    loadAvatarSource(file)
      .then((result) => {
        opened = result;
        if (alive) setSource(result);
        else URL.revokeObjectURL(result.url);
      })
      .catch((error) => {
        if (alive) latest.current.onError?.(error);
      });
    return () => {
      alive = false;
      if (opened) URL.revokeObjectURL(opened.url);
    };
  }, [file]);

  // 틀 크기 재기
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const measure = () => setViewport(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const natural = source
    ? { w: source.image.naturalWidth, h: source.image.naturalHeight }
    : null;
  // zoom 1 = 사진이 틀을 꽉 채우는 크기
  const baseScale = natural && viewport ? viewport / Math.min(natural.w, natural.h) : 0;

  /** 사진이 틀 밖으로 비지 않게 위치를 묶는다 */
  const fit = useCallback(
    ({ zoom, x, y }) => {
      const z = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
      if (!natural || !baseScale) return { zoom: z, x: 0, y: 0 };
      const scale = baseScale * z;
      const maxX = Math.max(0, (natural.w * scale - viewport) / 2);
      const maxY = Math.max(0, (natural.h * scale - viewport) / 2);
      return { zoom: z, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
    },
    [natural?.w, natural?.h, baseScale, viewport], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** 틀 가운데 기준 (px, py) 지점을 붙잡은 채로 크기를 바꾼다 */
  const zoomAround = useCallback(
    (nextZoom, px = 0, py = 0) => {
      const cur = viewRef.current;
      const z = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
      const ratio = z / cur.zoom;
      setView(fit({ zoom: z, x: px - (px - cur.x) * ratio, y: py - (py - cur.y) * ratio }));
    },
    [fit],
  );

  // 틀 크기가 바뀌면 위치 다시 묶기
  useEffect(() => {
    setView((cur) => fit(cur));
  }, [fit]);

  // 마우스 휠 (페이지가 같이 스크롤되지 않게 passive: false)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const py = event.clientY - rect.top - rect.height / 2;
      zoomAround(viewRef.current.zoom * Math.exp(-event.deltaY * 0.0015), px, py);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  // Esc 로 닫기, 뒤 화면 스크롤 막기
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previousFocus = document.activeElement;
    viewportRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !latest.current.busy) latest.current.onCancel?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus?.();
    };
  }, []);

  const relativePoint = (event) => {
    const rect = viewportRef.current.getBoundingClientRect();
    return {
      x: event.clientX - rect.left - rect.width / 2,
      y: event.clientY - rect.top - rect.height / 2,
    };
  };

  const onPointerDown = (event) => {
    if (!source || busy) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, relativePoint(event));
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        zoom: viewRef.current.zoom,
      };
    }
  };

  const onPointerMove = (event) => {
    const prev = pointers.current.get(event.pointerId);
    if (!prev) return;
    const point = relativePoint(event);
    pointers.current.set(event.pointerId, point);

    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      // 두 손가락 가운데를 붙잡고 크기 + 가운데가 움직인 만큼 이동
      const cur = viewRef.current;
      const z = clamp(pinch.current.zoom * (distance / pinch.current.distance), MIN_ZOOM, MAX_ZOOM);
      const ratio = z / cur.zoom;
      const moved = { x: (point.x - prev.x) / 2, y: (point.y - prev.y) / 2 };
      setView(
        fit({
          zoom: z,
          x: mid.x - (mid.x - cur.x) * ratio + moved.x,
          y: mid.y - (mid.y - cur.y) * ratio + moved.y,
        }),
      );
      return;
    }
    const cur = viewRef.current;
    setView(fit({ ...cur, x: cur.x + point.x - prev.x, y: cur.y + point.y - prev.y }));
  };

  const onPointerEnd = (event) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onKeyDown = (event) => {
    if (!source || busy) return;
    const cur = viewRef.current;
    const moves = {
      ArrowLeft: [KEY_MOVE_PX, 0],
      ArrowRight: [-KEY_MOVE_PX, 0],
      ArrowUp: [0, KEY_MOVE_PX],
      ArrowDown: [0, -KEY_MOVE_PX],
    };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      setView(fit({ ...cur, x: cur.x + dx, y: cur.y + dy }));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomAround(cur.zoom + KEY_ZOOM_STEP);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomAround(cur.zoom - KEY_ZOOM_STEP);
    }
  };

  const handleConfirm = async () => {
    if (!source || !baseScale || busy) return;
    const scale = baseScale * view.zoom;
    const size = viewport / scale;
    const sx = natural.w / 2 - (viewport / 2 + view.x) / scale;
    const sy = natural.h / 2 - (viewport / 2 + view.y) / scale;
    try {
      const blob = await renderAvatar(source.image, {
        sx: clamp(sx, 0, natural.w - size),
        sy: clamp(sy, 0, natural.h - size),
        size: Math.min(size, natural.w, natural.h),
      });
      onConfirm?.(blob);
    } catch (error) {
      latest.current.onError?.(error);
    }
  };

  return createPortal(
    <div className="avatarCropper" role="presentation">
      <div
        className="avatarCropper__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatarCropperTitle"
      >
        <div className="avatarCropper__header">
          <h2 id="avatarCropperTitle" className="avatarCropper__title">
            사진 위치 조정
          </h2>
          <button
            type="button"
            className="avatarCropper__close"
            aria-label="닫기"
            onClick={onCancel}
            disabled={busy}
          >
            <IoCloseOutline aria-hidden="true" />
          </button>
        </div>
        <p className="avatarCropper__hint">
          끌어서 위치를, 두 손가락이나 아래 막대로 크기를 맞춰 주세요.
        </p>

        <div
          ref={viewportRef}
          className={`avatarCropper__viewport${source ? "" : " is-loading"}`}
          tabIndex={0}
          aria-label="사진 위치. 방향키로 옮기고 +, - 로 크기 조정"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          {source && baseScale ? (
            <img
              className="avatarCropper__image"
              src={source.url}
              alt=""
              draggable={false}
              style={{
                width: natural.w * baseScale,
                height: natural.h * baseScale,
                transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
              }}
            />
          ) : null}
          <span className="avatarCropper__mask" aria-hidden="true" />
        </div>

        <input
          type="range"
          className="avatarCropper__zoom"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={view.zoom}
          onChange={(e) => zoomAround(Number(e.target.value))}
          disabled={!source || busy}
          aria-label="사진 크기"
        />

        <div className="avatarCropper__actions">
          <button
            type="button"
            className="avatarCropper__btn avatarCropper__btn--cancel"
            onClick={onCancel}
            disabled={busy}
          >
            취소
          </button>
          <button
            type="button"
            className="avatarCropper__btn avatarCropper__btn--confirm"
            onClick={() => void handleConfirm()}
            disabled={!source || busy}
          >
            {busy ? "저장 중…" : "저장"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
