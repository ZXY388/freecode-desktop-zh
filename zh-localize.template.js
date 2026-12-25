/* Freecode 简体中文界面翻译层（运行时 DOM 翻译，不改动应用逻辑） */
(function () {
  'use strict';
  if (window.__freecodeZhLoaded) return;
  window.__freecodeZhLoaded = true;

  var DICT = __DICT__;

  var SKIP_SEL = [
    'pre', 'code', 'kbd', 'samp', 'textarea', 'input',
    '[contenteditable=""]', '[contenteditable="true"]', '[contenteditable="plaintext-only"]',
    '[role="textbox"]', '.monaco-editor', '.cm-editor', '.cm-content',
    '.xterm', '.xterm-screen', '.xterm-helper-textarea',
    '[data-zh-skip]', '[class*="markdown"]', '[class*="prose"]', '[class*="monaco"]'
  ].join(', ');

  var CHROME_SEL = [
    'button', '[role="button"]', '[role="menuitem"]', '[role="menuitemradio"]', '[role="menuitemcheckbox"]',
    '[role="option"]', '[role="tab"]', '[role="switch"]', '[role="checkbox"]', '[role="radio"]',
    '[role="heading"]', '[role="menu"]', '[role="listbox"]', '[role="tooltip"]', '[role="status"]',
    '[role="alert"]', '[role="dialog"]', '[role="alertdialog"]', '[role="link"]',
    'label', 'legend', 'summary', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'caption',
    'nav', 'header', 'footer', 'option', 'optgroup', 'a[href]'
  ].join(', ');

  var ATTRS = ['placeholder', 'aria-label', 'title'];

  function lookup(text) {
    if (!text) return '';
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
    var collapsed = text.replace(/\s+/g, ' ').trim();
    return Object.prototype.hasOwnProperty.call(DICT, collapsed) ? DICT[collapsed] : '';
  }

  function translateText(node) {
    var raw = node.nodeValue;
    if (!raw) return;
    var lead = raw.match(/^\s*/)[0];
    var trail = raw.match(/\s*$/)[0];
    var core = raw.slice(lead.length, raw.length - trail.length);
    if (!core) return;
    var zh = lookup(core);
    if (!zh) return;
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return;
    if (parent.closest(SKIP_SEL)) return;
    if (!parent.closest(CHROME_SEL)) return;
    node.nodeValue = lead + zh + trail;
  }

  function translateAttr(el, name) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute(name)) return;
    var raw = el.getAttribute(name);
    if (!raw) return;
    var zh = lookup(raw);
    if (!zh) return;
    if (name !== 'placeholder') {
      if (el.closest(SKIP_SEL)) return;
      if (!el.closest(CHROME_SEL) && !el.matches('input, textarea')) return;
    }
    el.setAttribute(name, zh);
  }

  function translateElement(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest(SKIP_SEL)) return;
    for (var i = 0; i < ATTRS.length; i++) translateAttr(el, ATTRS[i]);
    var attrs = el.querySelectorAll('[placeholder],[aria-label],[title]');
    for (var j = 0; j < attrs.length; j++) {
      for (var k = 0; k < ATTRS.length; k++) translateAttr(attrs[j], ATTRS[k]);
    }
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) translateText(n);
  }

  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateText(root); return; }
    if (root.nodeType !== 1) return;
    translateElement(root);
  }

  function start() {
    document.documentElement.lang = 'zh-CN';
    if (/freecode/i.test(document.title) && /make something/i.test(document.title)) {
      document.title = 'Freecode — 动手创造';
    }
    translateTree(document.body);
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var added = m.addedNodes[j];
            if (added.nodeType === 1) translateTree(added);
            else if (added.nodeType === 3) translateText(added);
          }
        } else if (m.type === 'characterData') {
          translateText(m.target);
        } else if (m.type === 'attributes') {
          translateAttr(m.target, m.attributeName);
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
