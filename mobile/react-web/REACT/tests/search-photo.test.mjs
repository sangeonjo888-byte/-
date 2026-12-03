import assert from 'node:assert/strict';
import test from 'node:test';
import { validateSearchPhoto } from '../../JS/공통/searchPhoto.js';

const staticPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nrL0AAAAASUVORK5CYII=', 'base64');

function file(bytes, name, type) {
  return new File([bytes], name, { type });
}

test('PNG는 확장자와 MIME 대신 실제 헤더로 유효성을 검사한다', async () => {
  await validateSearchPhoto(file(staticPng, 'photo.bin', 'application/octet-stream'));
  await assert.rejects(validateSearchPhoto(file(Buffer.from('BMtest'), 'photo.bmp', 'image/bmp')), /JPG, PNG, WebP/);
});

test('손상·애니메이션·픽셀 초과 PNG는 압축 전에 거절한다', async () => {
  await assert.rejects(validateSearchPhoto(file(staticPng.subarray(0, 30), 'broken.png', 'image/png')), /읽지 못했어요/);
  const animationHeader = Buffer.from('000000086163544c000000020000000000000000', 'hex');
  const animated = Buffer.concat([staticPng.subarray(0, 33), animationHeader, staticPng.subarray(33)]);
  await assert.rejects(validateSearchPhoto(file(animated, 'animation.png', 'image/png')), /움직이는 사진/);
  const oversized = Buffer.from(staticPng);
  oversized.writeUInt32BE(5000, 16);
  oversized.writeUInt32BE(4001, 20);
  await assert.rejects(validateSearchPhoto(file(oversized, 'large.png', 'image/png')), /2천만 화소/);
});

test('애니메이션 WebP 헤더를 거절한다', async () => {
  const animated = Buffer.from('524946461600000057454250565038580a00000002000000000000000000', 'hex');
  await assert.rejects(validateSearchPhoto(file(animated, 'animated.webp', 'image/webp')), /움직이는 사진/);
});

test('10 MiB를 넘으면 대용량 파일 전체를 읽기 전에 거절한다', async () => {
  const oversized = {
    size: 10 * 1024 * 1024 + 1,
    arrayBuffer: () => { throw new Error('파일을 읽지 않아야 합니다.'); },
  };
  await assert.rejects(validateSearchPhoto(oversized), /10MiB/);
});
