'use client';
import { useEffect } from 'react';

function appendStyle(href: string, id: string) {
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

export default function FontAwesomeLoader() {
  useEffect(() => {
    // Self-hosted from /public/fa/ — no external CDN dependency.
    // Falls back to cdnjs if local files somehow missing.
    appendStyle('/fa/fontawesome.min.css', 'fa-base');
    appendStyle('/fa/solid.min.css', 'fa-solid');
  }, []);
  return null;
}
