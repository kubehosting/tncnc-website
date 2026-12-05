"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";

export function ProductLightbox({
  images,
  name,
  index,
  onClose,
  onShow,
}: {
  images: string[];
  name: string;
  index: number;
  onClose: () => void;
  onShow: (index: number) => void;
}) {
  const photos = images.map((image) => image.trim()).filter(Boolean);
  const count = photos.length;
  const current = photos[index] ?? photos[0];
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowLeft") {
        onShow(index - 1);
      } else if (event.key === "ArrowRight") {
        onShow(index + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onClose, onShow]);

  function keepOpen(event: MouseEvent) {
    event.stopPropagation();
  }

  if (!mounted || !current) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-10"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} photo ${index + 1} of ${count}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={current}
        alt={`${name} photo ${index + 1} of ${count}`}
        className="pointer-events-none max-h-[90vh] max-w-[92vw] object-contain"
        style={{ width: "92vw", height: "90vh" }}
      />
      <button
        type="button"
        aria-label="Close full photo"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-white text-xl font-bold text-navy shadow"
      >
        ×
      </button>
      {count > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(event) => {
              keepOpen(event);
              onShow(index - 1);
            }}
            className="absolute left-4 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-2xl text-navy shadow"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={(event) => {
              keepOpen(event);
              onShow(index + 1);
            }}
            className="absolute right-4 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-2xl text-navy shadow"
          >
            ›
          </button>
          <p className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-navy/80 px-3 py-1 text-xs font-semibold text-white">
            {index + 1} / {count}
          </p>
        </>
      ) : null}
    </div>,
    document.body,
  );
}
