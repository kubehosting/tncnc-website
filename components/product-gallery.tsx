"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ProductLightbox } from "@/components/product-lightbox";

const autoMs = 4000;

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const photos = images.map((image) => image.trim()).filter(Boolean);
  const count = photos.length;
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(count > 1);
  const [paused, setPaused] = useState(false);
  const dragStart = useRef<number | null>(null);
  const current = photos[index] ?? photos[0];

  useEffect(() => {
    setIndex(0);
    setOpen(false);
    setAuto(photos.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [photos.length, name]);

  useEffect(() => {
    if (!auto || paused || open || count < 2) {
      return;
    }
    const timer = window.setInterval(() => {
      setIndex((value) => (value + 1) % count);
    }, autoMs);
    return () => window.clearInterval(timer);
  }, [auto, paused, open, count, index]);

  function show(next: number) {
    if (count < 1) {
      return;
    }
    setIndex(((next % count) + count) % count);
  }

  if (!current) {
    return <div className="min-h-[22rem] rounded-xl bg-slate-100 sm:min-h-[28rem]" />;
  }

  return (
    <div>
      <div
        className="relative flex min-h-[22rem] cursor-zoom-in items-center justify-center overflow-hidden rounded-xl bg-slate-100 shadow-sm sm:min-h-[28rem]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={(event) => {
          dragStart.current = event.clientX;
        }}
        onPointerUp={(event) => {
          const start = dragStart.current;
          dragStart.current = null;
          const delta = start == null ? 0 : event.clientX - start;
          if (count > 1 && delta > 40) {
            show(index - 1);
            return;
          }
          if (count > 1 && delta < -40) {
            show(index + 1);
            return;
          }
          if (Math.abs(delta) < 12 && !(event.target as HTMLElement).closest("button")) {
            setOpen(true);
          }
        }}
      >
        <Image
          src={current}
          alt={`${name} photo ${index + 1} of ${count}`}
          fill
          className="object-contain p-2"
          sizes="(max-width: 1024px) 100vw, 55vw"
          priority={index === 0}
        />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute right-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-navy shadow"
        >
          Click to enlarge
        </button>
        {count > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => show(index - 1)}
              className="absolute left-3 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-2xl text-navy shadow"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => show(index + 1)}
              className="absolute right-3 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-2xl text-navy shadow"
            >
              ›
            </button>
            <div className="absolute bottom-3 left-3 rounded-full bg-navy/80 px-2.5 py-1 text-xs font-semibold text-white">
              {index + 1} / {count}
            </div>
            <button
              type="button"
              onClick={() => setAuto((value) => !value)}
              className="absolute bottom-3 right-3 z-10 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-navy shadow"
            >
              {auto ? "Auto on" : "Manual"}
            </button>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, photoIndex) => (
            <button
              key={`${photo}-${photoIndex}`}
              type="button"
              aria-label={`Show photo ${photoIndex + 1}`}
              onClick={() => show(photoIndex)}
              className={`relative h-[72px] w-[104px] shrink-0 overflow-hidden rounded-md border-2 bg-slate-100 ${
                photoIndex === index ? "border-navy" : "border-transparent"
              }`}
            >
              <Image src={photo} alt="" fill className="object-contain p-0.5" sizes="104px" />
            </button>
          ))}
        </div>
      ) : null}
      {open ? (
        <ProductLightbox
          images={photos}
          name={name}
          index={index}
          onClose={() => setOpen(false)}
          onShow={show}
        />
      ) : null}
    </div>
  );
}
