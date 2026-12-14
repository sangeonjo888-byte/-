import { Children } from 'react';
import { jsxDEV as reactJsxDEV, Fragment } from 'react/jsx-dev-runtime';
import { LocalizedElement } from './language.js';
export { Fragment };
export function jsxDEV(type, props, key, isStaticChildren, source, self) {
  const normalizedProps = Array.isArray(props?.children)
    ? { ...props, children: Children.toArray(props.children) }
    : props;
  return typeof type === 'string'
    ? reactJsxDEV(LocalizedElement, { tag: type, originalProps: normalizedProps, staticChildren: isStaticChildren }, key, false, source, self)
    : reactJsxDEV(type, normalizedProps, key, isStaticChildren, source, self);
}
