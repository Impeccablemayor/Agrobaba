import { useRef, useState } from 'react';
import { OptimizedImage } from './common/OptimizedImage';

/**
 * Listing photos on the product and service pages. Swipe between photos on touch screens
 * (scroll-snap), or pick one with the thumbnails (buttons, keyboard reachable). Give it a `key`
 * of the listing id so it starts at the first photo when the listing changes.
 */
export function ListingGallery({
  images,
  name,
  fallbackIcon = 'fa-seedling',
  fallbackText = 'No photo yet',
}: {
  images: string[];
  name: string;
  fallbackIcon?: string;
  fallbackText?: string;
}) {
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const count = images.length;

  if (count === 0) {
    return (
      <div className="lg lg-empty" role="img" aria-label={`${name}: no photo yet`}>
        <i className={`fa-solid ${fallbackIcon}`} aria-hidden="true"></i>
        <span aria-hidden="true">{fallbackText}</span>
      </div>
    );
  }

  function show(index: number) {
    setActive(index);
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: track.clientWidth * index, behavior: reduce ? 'auto' : 'smooth' });
  }

  function onScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    if (index !== active && index >= 0 && index < count) setActive(index);
  }

  return (
    <div className="lg">
      <div className="lg-frame">
        <div className="lg-track" ref={trackRef} onScroll={count > 1 ? onScroll : undefined}>
          {images.map((src, i) => (
            <div className="lg-slide" key={i} aria-hidden={i !== active}>
              <OptimizedImage
                src={src}
                alt={count > 1 ? `${name}, photo ${i + 1} of ${count}` : name}
                targetWidth={900}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                sizes="(max-width: 1023px) 100vw, 560px"
                fallbackIcon={fallbackIcon}
              />
            </div>
          ))}
        </div>
        {count > 1 && <span className="lg-counter" aria-hidden="true">{active + 1} / {count}</span>}
      </div>
      {count > 1 && (
        <div className="lg-thumbs" role="group" aria-label="Listing photos">
          {images.map((src, i) => (
            <button
              key={i}
              type="button"
              className={`lg-thumb${i === active ? ' is-active' : ''}`}
              onClick={() => show(i)}
              aria-label={`Show photo ${i + 1} of ${count}`}
              aria-pressed={i === active}
            >
              <OptimizedImage src={src} alt="" targetWidth={160} sizes="72px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
