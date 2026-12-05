"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mediaUrl } from "@/lib/media-url";

export function existingPhotoKey(url: string) {
  return `existing:${url}`;
}

export function newPhotoKey(index: number) {
  return `file:${index}`;
}

export function orderedImageUrls(existing: string[], uploaded: string[], mainKey: string) {
  const items = [
    ...existing.map((url) => ({ key: existingPhotoKey(url), url })),
    ...uploaded.map((url, index) => ({ key: newPhotoKey(index), url })),
  ];
  const main = items.find((item) => item.key === mainKey);
  const rest = items.filter((item) => item.key !== mainKey);
  return main ? [main.url, ...rest.map((item) => item.url)] : items.map((item) => item.url);
}

type Props = {
  existing: string[];
  onExistingChange: (urls: string[]) => void;
  files: File[];
  onFilesChange: (files: File[]) => void;
  mainKey: string;
  onMainKeyChange: (key: string) => void;
};

export function ImageUploadField({
  existing,
  onExistingChange,
  files,
  onFilesChange,
  mainKey,
  onMainKeyChange,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [files]);

  function addFiles(list: FileList | null) {
    if (!list?.length) {
      return;
    }
    onFilesChange([...files, ...Array.from(list)]);
  }

  function removeFile(index: number) {
    onFilesChange(files.filter((_, i) => i !== index));
  }

  const hasPhotos = existing.length + files.length > 0;

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700">Photos</p>
      <p className="mb-2 text-xs text-slate-500">
        Upload one or more photos, then choose the main product image. That photo is shown on inventory
        cards and the shop listing.
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-sm text-slate-600 hover:border-gold hover:bg-amber-50"
      >
        <span className="font-semibold text-navy">Add machine photos</span>
        <span className="mt-1 text-xs">JPG, JPEG, PNG, WEBP or GIF · up to 5MB each</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = "";
        }}
      />
      {hasPhotos ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {existing.map((url) => (
            <PhotoTile
              key={url}
              photoKey={existingPhotoKey(url)}
              mainKey={mainKey}
              onMainKeyChange={onMainKeyChange}
              onRemove={() => onExistingChange(existing.filter((item) => item !== url))}
            >
              {broken[url] ? (
                <p className="flex h-28 items-center px-2 text-center text-xs text-slate-500">
                  {url.split("/").pop()}
                </p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaUrl(url)}
                  alt=""
                  className="h-28 w-full object-cover"
                  onError={() => setBroken((current) => ({ ...current, [url]: true }))}
                />
              )}
            </PhotoTile>
          ))}
          {files.map((file, index) => (
            <PhotoTile
              key={`${file.name}-${file.size}-${index}`}
              photoKey={newPhotoKey(index)}
              mainKey={mainKey}
              onMainKeyChange={onMainKeyChange}
              onRemove={() => removeFile(index)}
            >
              {previews[index] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previews[index]} alt={file.name} className="h-28 w-full object-cover" />
              ) : (
                <p className="flex h-28 items-center px-2 text-center text-xs text-slate-500">{file.name}</p>
              )}
            </PhotoTile>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PhotoTile({
  photoKey,
  mainKey,
  onMainKeyChange,
  onRemove,
  children,
}: {
  photoKey: string;
  mainKey: string;
  onMainKeyChange: (key: string) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const isMain = mainKey === photoKey;
  return (
    <figure
      className={`relative overflow-hidden rounded-xl border bg-slate-50 ${
        isMain ? "border-gold ring-2 ring-gold/40" : "border-slate-200"
      }`}
    >
      {children}
      {isMain ? (
        <span className="absolute left-1 top-1 rounded bg-gold px-2 py-0.5 text-[11px] font-bold text-navy">
          Main photo
        </span>
      ) : null}
      <button
        type="button"
        className="absolute right-1 top-1 rounded bg-white/90 px-2 py-0.5 text-xs font-semibold text-rose-700"
        onClick={onRemove}
      >
        Remove
      </button>
      <label className="flex cursor-pointer items-center gap-1.5 bg-white/95 px-2 py-1.5 text-[11px] font-semibold text-navy">
        <input
          type="radio"
          name="main-photo"
          checked={isMain}
          onChange={() => onMainKeyChange(photoKey)}
          className="accent-navy"
        />
        {isMain ? "Used as main image" : "Use as main image"}
      </label>
    </figure>
  );
}
