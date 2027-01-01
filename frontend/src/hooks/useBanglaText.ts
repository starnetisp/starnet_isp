'use client';

import { useEffect } from 'react';
import { BN_TEXT } from '@/i18n/bnText';
import { BN_MORE, BN_PATTERNS } from '@/i18n/bnMore';

const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'data-label'];
/** Inside table rows (real data) only these status words are translated. */
const IN_ROWS = /^(paid|unpaid|partial|overdue|cancelled|active|inactive|suspended|sent|success|failed|pending|cash|approve|edit|view)$/i;

const DICT: Record<string, string> = { ...BN_MORE, ...BN_TEXT };

const AGO: Record<string, string> = { m: 'মিনিট', h: 'ঘণ্টা', d: 'দিন' };

const lookup = (text: string): string | undefined => {
  let key = text.replace(/\s+/g, ' ').trim();
  // status words arrive in lower case and are capitalised only by CSS
  if (/^(paid|unpaid|overdue|partial|cancelled|active|inactive|suspended|sent|failed|pending)$/.test(key)) key = key[0].toUpperCase() + key.slice(1);
  const ago = /^(\d+)([mhd]) ago$/.exec(key);
  if (ago) return text.replace(key, `${Number(ago[1]).toLocaleString('bn-BD')} ${AGO[ago[2]]} আগে`);
  if (Object.prototype.hasOwnProperty.call(DICT, key)) return text.replace(text.trim(), () => DICT[key]);
  const pattern = /[A-Za-z]/.test(key) ? BN_PATTERNS.find(([match]) => match.test(key)) : undefined;
  return pattern ? text.replace(text.trim(), () => key.replace(pattern[0], pattern[1])) : undefined;
};

/** Shows the remaining English labels in Bangla, and puts them back when English is chosen. */
export function useBanglaText(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const texts = new Map<Text, [string, string]>();
    const attrs = new Map<Element, Record<string, [string, string]>>();

    const text = (node: Text) => {
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style,textarea,.print-only,[data-no-translate]')) return;
      if (parent.closest('tbody td:not([colspan])') && !IN_ROWS.test((node.nodeValue ?? '').trim())) return;
      const original = node.nodeValue ?? '';
      const translated = lookup(original);
      if (translated === undefined || translated === original) return;
      texts.set(node, [original, translated]);
      node.nodeValue = translated;
    };
    const element = (el: Element) => {
      for (const name of ATTRIBUTES) {
        const original = el.getAttribute(name);
        const translated = original ? lookup(original) : undefined;
        if (!original || translated === undefined || translated === original) continue;
        attrs.set(el, { ...attrs.get(el), [name]: [original, translated] });
        el.setAttribute(name, translated);
      }
    };
    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return text(root as Text);
      if (!(root instanceof Element)) return;
      element(root);
      root.querySelectorAll('[placeholder],[title],[aria-label],[data-label]').forEach(element);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) text(node as Text);
    };

    walk(document.body);
    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === 'characterData') text(change.target as Text);
        else if (change.type === 'attributes') element(change.target as Element);
        else change.addedNodes.forEach(walk);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });

    return () => {
      observer.disconnect();
      texts.forEach(([original, translated], node) => {
        if (node.nodeValue === translated) node.nodeValue = original;
      });
      attrs.forEach((values, el) => Object.entries(values).forEach(([name, [original, translated]]) => {
        if (el.getAttribute(name) === translated) el.setAttribute(name, original);
      }));
    };
  }, [enabled]);
}
