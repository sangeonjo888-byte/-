export function HanjiCard({ as: Element = 'section', className = '', ...props }) {
  return <Element {...props} className={`hanji-card ${className}`.trim()} />;
}

export function HanjiButton({ variant = 'outline', className = '', type = 'button', ...props }) {
  return <button {...props} type={type} className={`button button-${variant} ${className}`.trim()} />;
}
