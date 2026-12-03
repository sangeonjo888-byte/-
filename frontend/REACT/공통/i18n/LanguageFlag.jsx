function starPoints(x, y, radius, innerRadius = radius * 0.382, tips = 5, angle = -Math.PI / 2) {
  return Array.from({ length: tips * 2 }, (_, index) => {
    const theta = angle + Math.PI * index / tips;
    const distance = index % 2 ? innerRadius : radius;
    return [x + Math.cos(theta) * distance, y + Math.sin(theta) * distance].join(',');
  }).join(' ');
}

function AmericanFlag() {
  return <>
    {Array.from({ length: 7 }, (_, index) =>
      <rect key={index} y={index * 40 / 13} width="30" height={20 / 13} fill="#b22234" />)}
    <rect key="canton" width="12" height={140 / 13} fill="#3c3b6e" />
    {Array.from({ length: 9 }, (_, row) =>
      Array.from({ length: row % 2 ? 5 : 6 }, (_, column) => (
        <polygon key={row + ':' + column} points={starPoints(1 + column * 2 + (row % 2), (row + 1) * 140 / 130, 0.54)} fill="#fff" />
      )))}
  </>;
}

function KoreanFlag() {
  const trigrams = [
    [6, 4, -56, [false, false, false]],
    [24, 4, 56, [true, false, true]],
    [6, 16, 56, [false, true, false]],
    [24, 16, -56, [true, true, true]]
  ];
  return <>
    <g key="taeguk" transform="rotate(34 15 10)">
      <circle key="red" cx="15" cy="10" r="5" fill="#cd2e3a" />
      <path key="blue" d="M10 10a5 5 0 0 0 10 0a2.5 2.5 0 0 0-5 0a2.5 2.5 0 0 1-5 0" fill="#0047a0" />
    </g>
    {trigrams.map(([x, y, angle, lines]) => (
      <g key={x + ':' + y} transform={`translate(${x} ${y}) rotate(${angle})`} fill="#111">
        {lines.map((broken, index) => (
          <g key={index} transform={`translate(0 ${(index - 1) * 1.4})`}>
            <rect key="left" x="-2.5" width={broken ? 2.15 : 5} height="0.9" />
            {broken && <rect key="right" x="0.35" width="2.15" height="0.9" />}
          </g>
        ))}
      </g>
    ))}
  </>;
}

function ChineseFlag() {
  return <>
    <rect key="red-field" width="30" height="20" fill="#de2910" />
    <polygon key="large-star" points={starPoints(5, 5, 3)} fill="#ffde00" />
    {[[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => (
      <polygon key={y} points={starPoints(x, y, 1, 0.382, 5, Math.atan2(5 - y, 5 - x))} fill="#ffde00" />
    ))}
  </>;
}

function TaiwaneseFlag() {
  return <>
    <rect key="red-field" width="30" height="20" fill="#fe0000" />
    <rect key="blue-field" width="15" height="10" fill="#000095" />
    <polygon key="sun-rays" points={starPoints(7.5, 5, 3.75, 2.1, 12)} fill="#fff" />
    <circle key="sun-inner" cx="7.5" cy="5" r="2.08" fill="#000095" />
    <circle key="sun-center" cx="7.5" cy="5" r="1.88" fill="#fff" />
  </>;
}

const flags = {
  en: <AmericanFlag />,
  ko: <KoreanFlag />,
  ja: <circle cx="15" cy="10" r="6" fill="#bc002d" />,
  'zh-CN': <ChineseFlag />,
  'zh-TW': <TaiwaneseFlag />,
  vi: <>
    <rect key="red-field" width="30" height="20" fill="#da251d" />
    <polygon key="star" points={starPoints(15, 10, 6)} fill="#ff0" />
  </>,
  th: <>
    <rect key="top" width="30" height="20" fill="#a51931" />
    <rect key="middle" y={10 / 3} width="30" height={40 / 3} fill="#f4f5f8" />
    <rect key="center" y={20 / 3} width="30" height={20 / 3} fill="#2d2a4a" />
  </>,
  id: <rect width="30" height="10" fill="#ce1126" />
};

export default function LanguageFlag({ code }) {
  return <svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true" focusable="false" data-flag={code}>
    <rect key="background" width="30" height="20" fill="#fff" />
    <g key="flag-design">{flags[code]}</g>
  </svg>;
}
