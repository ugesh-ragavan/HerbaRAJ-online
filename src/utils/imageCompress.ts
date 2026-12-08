/**
 * Client-side image compression for Customer Profile, Before, and Day-by-Day After photos.
 * Ensures images stay compact (< 200 KB data URL) for snappy Firestore cloud sync.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 640,
  initialQuality = 0.78,
  maxDataUrlChars = 210000
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Selected file is not a supported image format.'));
    image.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image processing.');
  }

  let scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
  let quality = initialQuality;

  for (let attempt = 0; attempt < 5; attempt++) {
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const encoded = canvas.toDataURL('image/jpeg', quality);
    if (encoded.length <= maxDataUrlChars) {
      return encoded;
    }
    quality = Math.max(0.45, quality - 0.1);
    scale *= 0.82;
  }

  const finalEncoded = canvas.toDataURL('image/jpeg', 0.45);
  if (finalEncoded.length > 235000) {
    throw new Error('Image is still too large after compression. Please choose a smaller photo.');
  }
  return finalEncoded;
}

export function computeAgeFromDob(dobIso: string): number | null {
  if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [y, m, d] = dobIso.split('-').map(Number);
  const birth = new Date(y, m - 1, d);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : null;
}
