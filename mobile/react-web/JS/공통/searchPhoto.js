export const searchPhotoAccept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
const maxBytes = 10 * 1024 * 1024;
const maxPixels = 20_000_000;
const invalid = '사진을 읽지 못했어요. 다른 사진을 선택해 주세요.';
const unsupported = 'JPG, PNG, WebP 사진만 선택할 수 있어요.';
const animated = '움직이는 사진은 사용할 수 없어요.';
const tooLarge = '사진은 10MiB 이하로 선택해 주세요.';
const tooManyPixels = '사진은 2천만 화소 이하로 선택해 주세요.';
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegSof = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

class PhotoInputError extends Error {}

function stop(message = invalid) {
  throw new PhotoInputError(message);
}

function fourCC(bytes, offset) {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

function checkPixels(width, height) {
  if (width < 1 || height < 1) stop();
  if (width * height > maxPixels) stop(tooManyPixels);
}

function readPng(bytes, view) {
  if (bytes.length < 33 || view.getUint32(8) !== 13 || fourCC(bytes, 12) !== 'IHDR') stop();
  checkPixels(view.getUint32(16), view.getUint32(20));
  let hasImage = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset);
    const next = offset + 12 + length;
    if (next > bytes.length) stop();
    const tag = fourCC(bytes, offset + 4);
    if (tag === 'acTL' || tag === 'fcTL' || tag === 'fdAT') stop(animated);
    if (tag === 'IDAT') hasImage = true;
    if (tag === 'IEND' && length === 0 && hasImage) return;
    offset = next;
  }
  stop();
}

function readWebp(bytes, view) {
  const end = view.getUint32(4, true) + 8;
  if (end > bytes.length || end < 20) stop();
  let hasImage = false;
  for (let offset = 12; offset + 8 <= end;) {
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const next = start + length + (length % 2);
    if (next > end) stop();
    const tag = fourCC(bytes, offset);
    if (tag === 'ANIM' || tag === 'ANMF') stop(animated);
    if (tag === 'VP8X') {
      if (length < 10) stop();
      if (bytes[start] & 2) stop(animated);
      const width = 1 + bytes[start + 4] + (bytes[start + 5] << 8) + (bytes[start + 6] << 16);
      const height = 1 + bytes[start + 7] + (bytes[start + 8] << 8) + (bytes[start + 9] << 16);
      checkPixels(width, height);
    } else if (tag === 'VP8L') {
      if (length < 5 || bytes[start] !== 0x2f) stop();
      const dimensions = view.getUint32(start + 1, true);
      checkPixels(1 + (dimensions & 0x3fff), 1 + ((dimensions >>> 14) & 0x3fff));
      hasImage = true;
    } else if (tag === 'VP8 ') {
      if (length < 10 || bytes[start + 3] !== 0x9d || bytes[start + 4] !== 1 || bytes[start + 5] !== 0x2a) stop();
      checkPixels(view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff);
      hasImage = true;
    }
    offset = next;
  }
  if (!hasImage) stop();
}

function readJpeg(bytes, view) {
  let hasFrame = false;
  for (let offset = 2; offset + 4 <= bytes.length;) {
    if (bytes[offset++] !== 0xff) stop();
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda && hasFrame) return;
    if (offset + 2 > bytes.length) stop();
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) stop();
    if (marker === 0xe2 && length >= 6 && fourCC(bytes, offset + 2) === 'MPF\0') stop(animated);
    if (jpegSof.has(marker)) {
      if (length < 8) stop();
      checkPixels(view.getUint16(offset + 5), view.getUint16(offset + 3));
      hasFrame = true;
    }
    offset += length;
  }
  stop();
}

export async function validateSearchPhoto(file) {
  if (!file.size) stop();
  if (file.size > maxBytes) stop(tooLarge);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (pngSignature.every((value, offset) => bytes[offset] === value)) readPng(bytes, view);
  else if (fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WEBP') readWebp(bytes, view);
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) readJpeg(bytes, view);
  else if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) stop();
  else stop(unsupported);
}

export async function prepareSearchPhoto(file) {
  let url;
  try {
    await validateSearchPhoto(file);
    url = URL.createObjectURL(file);
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    const { naturalWidth: width, naturalHeight: height } = photo;
    checkPixels(width, height);
    const scale = Math.min(1, 900 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.76);
  } catch (error) {
    if (error instanceof PhotoInputError) throw error;
    stop();
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
