import { imageUrl } from '../../JS/공통/backendApi.js';
import { useLanguage } from './i18n/language.js';
import '../../CSS/공통/photo-credit.css';

const labels = {
  ko: ['사진 출처', '원본', '이용조건', '배경을 제거한 투명 PNG'],
  en: ['Photo credit', 'Original', 'License', 'Background removed for transparent PNG'],
  ja: ['写真の出典', '原本', 'ライセンス', '背景を除去した透明PNG'],
  'zh-CN': ['照片来源', '原图', '许可', '已移除背景的透明 PNG'],
  'zh-TW': ['照片來源', '原圖', '授權', '已移除背景的透明 PNG'],
  vi: ['Nguồn ảnh', 'Ảnh gốc', 'Giấy phép', 'PNG trong suốt đã xóa nền'],
  th: ['ที่มาของภาพ', 'ภาพต้นฉบับ', 'สัญญาอนุญาต', 'PNG โปร่งใสที่ลบพื้นหลังแล้ว'],
  id: ['Kredit foto', 'Foto asli', 'Lisensi', 'PNG transparan dengan latar dihapus'],
};

function externalUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function creditForSource(photos, source) {
  return photos?.find(photo => imageUrl(photo) === source && photo.author);
}

export default function PhotoCredit({ photo }) {
  const language = useLanguage();
  const source = externalUrl(photo?.source_url);
  const license = externalUrl(photo?.license_url);
  if (!source || !photo?.author || !photo.license) return null;
  const [title, original, terms, backgroundRemoved] = labels[language] || labels.en;
  const changes = photo.changes?.startsWith('Background removed;') ? backgroundRemoved : photo.changes;
  return <aside className="food-photo-credit" aria-label={title}>
    <span translate="no">{photo.author} · {photo.license}</span>
    <a href={source} target="_blank" rel="noreferrer">{original}</a>
    {license && <a href={license} target="_blank" rel="noreferrer">{terms}</a>}
    {changes && <span>{changes}</span>}
  </aside>;
}
