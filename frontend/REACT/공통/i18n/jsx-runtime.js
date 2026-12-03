import { Children } from 'react';
import { jsx as reactJsx, jsxs as reactJsxs, Fragment } from 'react/jsx-runtime';
import { LocalizedElement } from './language.js';
export { Fragment };
export function jsx(type, props, key) {
  const normalizedProps = Array.isArray(props?.children)
    ? { ...props, children: Children.toArray(props.children) }
    : props;
  return typeof type === 'string'
    ? reactJsx(LocalizedElement, { tag: type, originalProps: normalizedProps, staticChildren: false }, key)
    : reactJsx(type, normalizedProps, key);
}
export function jsxs(type, props, key) {
  const normalizedProps = Array.isArray(props?.children)
    ? { ...props, children: Children.toArray(props.children) }
    : props;
  return typeof type === 'string'
    ? reactJsxs(LocalizedElement, { tag: type, originalProps: normalizedProps, staticChildren: true }, key)
    : reactJsxs(type, normalizedProps, key);
}
