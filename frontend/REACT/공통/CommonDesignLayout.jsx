import commonBackground from '../../assets/design/common/common-background.png';
import '../../CSS/공통/common-design-layout.css';
import '../../CSS/공통/common-design-pages.css';
import { Children, cloneElement, createContext, isValidElement } from 'react';

export const CommonDesignContext = createContext(false);

// 배경·기능 콘텐츠·내비게이션을 같은 프레임에서 분리하여 관리합니다.
export default function CommonDesignLayout({ className = '', enabled = true, navigation, children, ...props }) {
  const content = Children.map(children, child => {
    if (!enabled || !isValidElement(child)) return child;
    // 프로젝트의 번역용 JSX 래퍼에 들어 있는 원래 main 속성도 보존합니다.
    const localizedMain = child.props.tag === 'main';
    if (child.type !== 'main' && !localizedMain) return child;
    const originalProps = localizedMain ? child.props.originalProps : child.props;
    const classes = originalProps.className || '';
    const className = classes.includes('common-design-content') ? classes : `${classes} common-design-content`;
    return cloneElement(child, localizedMain ? { originalProps: { ...originalProps, className } } : { className });
  });
  return (
    <CommonDesignContext.Provider value={enabled}>
    <div {...props} className={className + (enabled ? ' common-design-layout' + (className.includes('is-search-home') ? '' : ' common-design-page') : '')}>
      {enabled && <div className="common-design-background" aria-hidden="true"
        style={{ borderImageSource: `url("${commonBackground}")` }} />}
      {content}
      {navigation}
    </div>
    </CommonDesignContext.Provider>
  );
}
