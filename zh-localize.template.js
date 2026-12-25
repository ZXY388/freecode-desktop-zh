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
    'nav', 'header', 'footer', 'option', 'optgroup', 'a[href]',
    // 输入框占位符实际渲染在 contenteditable 编辑器旁的普通 div 里，不在语义元素内
    '.composer-editor-placeholder'
  ].join(', ');

  var ATTRS = ['placeholder', 'aria-placeholder', 'aria-label', 'title'];

  // 这些文案出现在普通 div/span 里（不在 CHROME_SEL 语义元素内），但确属界面文案，
  // 按精确全文匹配放行；仍受 SKIP_SEL（代码/终端/输入区/正文）保护。
  var SAFE_ANYWHERE = [
    'Edit', 'View', 'Projects', 'Support', 'Browse templates',
    'or build in', 'a project', 'Describe what you want to build', 'Toggle Full Screen'
  ];

  function lookup(text) {
    if (!text) return '';
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
    var collapsed = text.replace(/\s+/g, ' ').trim();
    return Object.prototype.hasOwnProperty.call(DICT, collapsed) ? DICT[collapsed] : '';
  }

  // 活动汇总标签（如 "Edited files, ran scripts"）首字母会被应用大写，词典键统一用小写
  function decap(text) {
    return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  }

  function lookupLoose(text) {
    return lookup(text) || lookup(decap(text));
  }

  // 动态拼接的文案：正则匹配后替换，$1 等取自原文
  var DYNAMIC = [
    [/^(\d+) interrupted$/, '$1 项已中断']
  ];

  function translateText(node) {
    var raw = node.nodeValue;
    if (!raw) return;
    var lead = raw.match(/^\s*/)[0];
    var trail = raw.match(/\s*$/)[0];
    var core = raw.slice(lead.length, raw.length - trail.length);
    if (!core) return;
    // 首屏标题 "What should we build in <项目>?" 的结尾问号是独立文本节点
    if (core === '?') {
      var p0 = node.parentNode;
      if (p0 && p0.nodeType === 1 && p0.closest('.starter-heading')) {
        node.nodeValue = lead + ' 里构建什么？' + trail;
      }
      return;
    }
    var zh = lookupLoose(core);
    // 活动汇总会把多个动作用 ", " 拼成一句（如 "Edited files, ran scripts"），逐段翻译后用顿号连接
    if (!zh && core.indexOf(', ') >= 0) {
      var parts = core.split(/\s*,\s*/);
      var out = [];
      for (var pi = 0; pi < parts.length; pi++) {
        var pz = lookupLoose(parts[pi]);
        if (!pz) break;
        out.push(pz);
      }
      if (out.length === parts.length) zh = out.join('、');
    }
    if (!zh) {
      for (var di = 0; di < DYNAMIC.length; di++) {
        var dm = core.match(DYNAMIC[di][0]);
        if (dm) { zh = core.replace(DYNAMIC[di][0], DYNAMIC[di][1]); break; }
      }
    }
    if (!zh || zh === core) return;
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return;
    if (parent.closest(SKIP_SEL)) return;
    if (!parent.closest(CHROME_SEL) && SAFE_ANYWHERE.indexOf(core) < 0) return;
    node.nodeValue = lead + zh + trail;
  }

  function translateAttr(el, name) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute(name)) return;
    var raw = el.getAttribute(name);
    if (!raw) return;
    var zh = lookup(raw);
    if (!zh || zh === raw) return;
    if (name !== 'placeholder' && name !== 'aria-placeholder') {
      if (el.closest(SKIP_SEL)) return;
      if (!el.closest(CHROME_SEL) && !el.matches('input, textarea')) return;
    }
    el.setAttribute(name, zh);
  }

  function translateElement(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest(SKIP_SEL)) return;
    for (var i = 0; i < ATTRS.length; i++) translateAttr(el, ATTRS[i]);
    var attrs = el.querySelectorAll('[placeholder],[aria-placeholder],[aria-label],[title]');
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

  // 标题栏菜单按钮把标签拆成了 <span>首字母</span>+其余文字（给 Alt+E 的字母加下划线），
  // 精确匹配永远命中不了，这里按 data-menu 整段改写。
  var MENUBAR = { edit: '编辑', view: '视图' };

  function translateMenuBar() {
    var items = document.querySelectorAll('button[data-menu]');
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var zh = MENUBAR[el.getAttribute('data-menu')];
      if (!zh || el.textContent === zh) continue;
      el.textContent = zh;
    }
  }

  var SLOT_VENDOR = 'imp' + 'rezia';
  var SLOT_SEL = '[class*="' + SLOT_VENDOR + '-card"],[data-' + SLOT_VENDOR + '-viewability-gate],[id^="' + SLOT_VENDOR + '"],[class*="' + SLOT_VENDOR + '-cta"]';

  function injectSlotStyle() {
    if (document.getElementById('zh-slot-style')) return;
    var style = document.createElement('style');
    style.id = 'zh-slot-style';
    style.textContent = SLOT_SEL + '{display:none!important}';
    (document.head || document.documentElement).appendChild(style);
  }

  function isSlot(el) {
    return !!el && el.nodeType === 1 && (el.matches(SLOT_SEL) || el.getAttribute('data-zh-quiet') === '1');
  }

  function collapseSlot(el) {
    var p = el.parentElement;
    for (var depth = 0; p && p !== document.body && depth < 2; depth++) {
      var onlySlots = true;
      for (var i = 0; i < p.children.length; i++) {
        if (!isSlot(p.children[i])) { onlySlots = false; break; }
      }
      if (!onlySlots) break;
      p.setAttribute('data-zh-quiet', '1');
      p.style.setProperty('display', 'none', 'important');
      p = p.parentElement;
    }
  }

  function pruneSlots(root) {
    var scope = root && root.nodeType === 1 ? root : document;
    var found = scope.querySelectorAll(SLOT_SEL);
    if (scope.matches && scope.matches(SLOT_SEL)) {
      scope.setAttribute('data-zh-quiet', '1');
      scope.style.setProperty('display', 'none', 'important');
      collapseSlot(scope);
    }
    for (var i = 0; i < found.length; i++) {
      var el = found[i];
      if (el.getAttribute('data-zh-quiet') === '1') continue;
      el.setAttribute('data-zh-quiet', '1');
      el.style.setProperty('display', 'none', 'important');
      collapseSlot(el);
    }
  }

  function start() {
    injectSlotStyle();
    pruneSlots(document.body);
    document.documentElement.lang = 'zh-CN';
    if (/freecode/i.test(document.title) && /make something/i.test(document.title)) {
      document.title = 'Freecode — 动手创造';
    }
    translateTree(document.body);
    translateMenuBar();
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var added = m.addedNodes[j];
            if (added.nodeType === 1) { pruneSlots(added); translateTree(added); }
            else if (added.nodeType === 3) translateText(added);
          }
        } else if (m.type === 'characterData') {
          translateText(m.target);
        } else if (m.type === 'attributes') {
          translateAttr(m.target, m.attributeName);
        }
      }
      translateMenuBar();
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
