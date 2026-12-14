import React, { useState } from 'react';

export default function ItemThumbnail({ src, itemName, onPreview, compact = false }) {
  const [failedSource, setFailedSource] = useState(null);
  const className = compact ? 'item-thumbnail item-thumbnail-small' : 'item-thumbnail';

  if (!src || src === failedSource) {
    const initial = itemName?.trim().charAt(0).toUpperCase() || '?';
    return <span className={className} aria-hidden="true">{initial}</span>;
  }

  const photo = (
    <img className={className} src={src} alt={onPreview ? itemName : ''} loading="lazy"
      onError={() => setFailedSource(src)} />
  );

  return onPreview ? (
    <button type="button" className="item-preview" onClick={onPreview}>{photo}</button>
  ) : photo;
}
