// Drapeaux en SVG (les émojis de drapeaux ne s'affichent pas sous Windows).
const R = (x, y, w, h, fill) => <rect key={`${x}${y}${fill}`} x={x} y={y} width={w} height={h} fill={fill} />;
const FLAGS = {
  fr: [R(0, 0, 10, 20, '#0055a4'), R(10, 0, 10, 20, '#fff'), R(20, 0, 10, 20, '#ef4135')],
  it: [R(0, 0, 10, 20, '#009246'), R(10, 0, 10, 20, '#fff'), R(20, 0, 10, 20, '#ce2b37')],
  de: [R(0, 0, 30, 7, '#000'), R(0, 7, 30, 6, '#dd0000'), R(0, 13, 30, 7, '#ffce00')],
  es: [R(0, 0, 30, 5, '#aa151b'), R(0, 5, 30, 10, '#f1bf00'), R(0, 15, 30, 5, '#aa151b')],
  ja: [R(0, 0, 30, 20, '#fff'), <circle key="c" cx="15" cy="10" r="6" fill="#bc002d" />],
  pt: [R(0, 0, 30, 20, '#009c3b'), <polygon key="d" points="15,2.5 27.5,10 15,17.5 2.5,10" fill="#ffdf00" />, <circle key="c" cx="15" cy="10" r="4.5" fill="#002776" />],
  'zh-tw': [R(0, 0, 30, 20, '#fe0000'), R(0, 0, 15, 10, '#000095'), <circle key="c" cx="7.5" cy="5" r="2.6" fill="#fff" />],
  en: [
    R(0, 0, 30, 20, '#012169'),
    <path key="w" d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />,
    <path key="r" d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.4" />,
    R(12, 0, 6, 20, '#fff'), R(0, 7, 30, 6, '#fff'), R(13.2, 0, 3.6, 20, '#c8102e'), R(0, 8.2, 30, 3.6, '#c8102e'),
  ],
};

export default function Flag({ code, width = 30 }) {
  return (
    <svg className="flag" viewBox="0 0 30 20" width={width} height={(width * 2) / 3} aria-hidden="true" focusable="false">
      {FLAGS[code] || R(0, 0, 30, 20, '#ccc')}
    </svg>
  );
}
