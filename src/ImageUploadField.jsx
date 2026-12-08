import React, { useState } from 'react';
import { compressImageToDataUrl } from './image-compression.js';

export default function ImageUploadField({ label, value, onChange, onRemove, maxBytes = 500 * 1024 }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG or WebP image.'); event.target.value = ''; return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Choose an image smaller than 12 MB.'); event.target.value = ''; return;
    }
    setBusy(true); setError('');
    try {
      onChange(await compressImageToDataUrl(file, { maxBytes, maxDimension: 1600 }));
    } catch (cause) {
      setError(cause.message || 'Could not process this image.');
    } finally {
      setBusy(false);
    }
  }
  return <div className="field image-upload-field"><span>{label}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy} /><small>{busy ? <span className="image-processing-indicator"><i />Compressing image…</span> : `JPG, PNG or WebP · up to 12 MB. Optimised to ${Math.round(maxBytes / 1024)} KB.`}</small>{value && <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}><img src={value} alt={`${label} preview`} style={{ width: 150, height: 90, objectFit: 'cover', background: '#efeee6' }} />{onRemove && <button type="button" className="secondary" onClick={() => { onRemove(); setError(''); }}>Remove image</button>}</div>}{error && <small role="alert" style={{ color: '#9b5144' }}>{error}</small>}</div>;
}
