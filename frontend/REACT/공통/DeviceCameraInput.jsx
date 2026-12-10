async function prepareCameraPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // 촬영 원본을 기존 사진 API가 받는 JPEG와 해상도로 맞춥니다.
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    return jpeg ? new File([jpeg], 'camera.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function DeviceCameraInput({ inputRef, onPhoto }) {
  async function registerPhoto(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const photo = await prepareCameraPhoto(file);
    if (!input.isConnected || input.files?.[0] !== file) return;
    input.value = '';
    onPhoto(photo);
  }

  return <input ref={inputRef} type="file" accept="image/*" capture="environment" hidden
    onClick={event => { event.currentTarget.value = ''; }} onChange={registerPhoto} />;
}
