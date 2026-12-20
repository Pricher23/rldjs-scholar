import { createElement, Fragment, type ReactNode } from 'react'

const ALLOWED = new Set(['i', 'em', 'b', 'strong', 'sup', 'sub', 'span', 'div'])

function convert(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const tag = (node as Element).tagName.toLowerCase()
  const children = Array.from(node.childNodes).map(convert)
  return ALLOWED.has(tag) ? createElement(tag, { key }, children) : createElement(Fragment, { key }, children)
}

/**
 * Renders formatted citation HTML as React elements, keeping only inline formatting tags and
 * dropping every attribute. Field values come from the database, so the HTML is never injected raw.
 */
export function SafeHtml({ html }: { html: string }) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return <>{Array.from(doc.body.childNodes).map(convert)}</>
}
