/* ============================================================
   core.js — 全站公共框架
   · 注入顶部导航（P01-01）与页脚（P01-05），一处修改全站生效
   · 双主题切换（localStorage 持久化 + 跟随系统）
   · 公共组件：YC.tag / YC.modal / YC.countdown / YC.toast 等
   · URL 参数与统一跳转工具
   公共文件，仅吴迪可修改
   ============================================================ */

(function (global) {
  'use strict';

  var BASE = document.body.dataset.base || './';   // './' 首页 | '../' pages/ 子页
  var PAGE = document.body.dataset.page || 'P01';

  /* ---------- 主题 ---------- */
  var THEME_KEY = 'yc-theme';
  function systemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyTheme(t) {
    document.documentElement.dataset.theme = (t === 'system' ? systemTheme() : t);
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(saved || 'system');
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        var cur = null; try { cur = localStorage.getItem(THEME_KEY); } catch (e) {}
        if (!cur) applyTheme('system');
      });
    }
  }
  function toggleTheme() {
    var cur = document.documentElement.dataset.theme;
    var next = cur === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme(next);
    YC.toast('已切换到' + (next === 'dark' ? '银河自习室（深色）' : '国画清雅（浅色）') + '主题', 'success');
    return next;
  }

  /* ---------- 路径工具 ---------- */
  function inPages() { return BASE === '../'; }
  function pageHref(file) { return inPages() ? file : 'pages/' + file; }   // 页面间链接
  function asset(path) { return BASE + path; }                            // 静态资源

  /* ---------- 导航数据 ---------- */
  var NAV = [
    ['P01', '首页',           'index.html'],
    ['P02', '空间查询与预约', 'p02.html'],
    ['P03', '座位使用',       'p03.html'],
    ['P04', '消息服务',       'p04.html'],
    ['P05', '个人中心',       'p05.html'],
    ['P06', '自习社区',       'p06.html']
  ];
  function isActive(p) { return PAGE === p || PAGE.indexOf(p + '-') === 0; }

  function getUser() {
    try { return JSON.parse(localStorage.getItem('yc-user') || 'null'); } catch (e) { return null; }
  }
  function unreadCount() {
    var read = []; try { read = JSON.parse(localStorage.getItem('yc-notices-read') || '[]'); } catch (e) {}
    var list = (global.YC_DATA && global.YC_DATA.notices) || [];
    return list.filter(function (n) { return read.indexOf(n.id) < 0; }).length;
  }

  function headerHTML() {
    var u = getUser();
    var unread = unreadCount();
    var roleExtra = (u && u.loggedIn)
      ? '<a href="' + pageHref('p07.html') + '">志愿者工作台</a>'
      : '';
    return '' +
      '<header class="yc-header"><div class="yc-header-inner">' +
        '<a class="yc-logo" href="' + (inPages() ? 'index.html' : 'index.html') + '">' +
          '<img class="logo-light" src="' + asset('assets/logo-light.png') + '" alt="云窗自习">' +
          '<img class="logo-dark" src="' + asset('assets/logo-dark.png') + '" alt="云窗自习">' +
          '<span>云窗自习</span></a>' +
        '<nav class="yc-nav" aria-label="主导航">' +
          NAV.map(function (item) {
            return '<a href="' + (item[1] === '首页' ? (inPages() ? 'index.html' : 'index.html') : pageHref(item[2])) +
              '" class="' + (isActive(item[0]) ? 'is-active' : '') + '">' + item[1] + '</a>';
          }).join('') + roleExtra +
        '</nav>' +
        '<div class="yc-header-actions">' +
          '<button id="yc-theme-toggle" class="yc-icon-btn" aria-label="切换主题" title="切换主题">◐</button>' +
          (u && u.loggedIn
            ? '<a href="' + pageHref('p05.html') + '">' + (u.name || '我的账号') + '</a>'
            : '<a href="' + pageHref('p05-01.html') + '">登录/注册</a>') +
          '<a href="' + pageHref('p04-01.html') + '">消息' + (unread ? '<span class="yc-badge">' + unread + '</span>' : '') + '</a>' +
        '</div>' +
      '</div></header>';
  }

  function footerHTML() {
    return '' +
      '<footer class="yc-footer" data-block="P01-05">' +
        '<span>关于我们</span>' +
        '<a href="' + pageHref('p04-01.html') + '?tab=guide">帮助中心</a>' +
        '<a href="' + pageHref('p04-01.html') + '?tab=feedback">意见反馈</a>' +
        '<a href="' + pageHref('p07.html') + '">志愿者工作台</a>' +
        '<span class="yc-copy">© 2026 云窗自习 · 课程设计作品</span>' +
      '</footer>';
  }

  function renderHeader() {
    var el = document.getElementById('site-header');
    if (el) {
      el.innerHTML = headerHTML();
      var btn = document.getElementById('yc-theme-toggle');
      if (btn) btn.addEventListener('click', toggleTheme);
    }
  }
  function renderFooter() {
    var el = document.getElementById('site-footer');
    if (el) el.innerHTML = footerHTML();
  }

  /* ---------- URL 参数 ---------- */
  function param(name, fallback) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : (fallback || '');
  }

  /* ---------- 公共组件 ---------- */
  var STATUS = ['空闲', '已预约', '使用中', '临时保留', '暂停使用'];
  function tag(status) {
    var s = STATUS.indexOf(status) >= 0 ? status : '空闲';
    return '<span class="yc-tag yc-tag--' + s + '">' + s + '</span>';
  }
  function toast(msg, type) {
    var wrap = document.querySelector('.yc-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'yc-toast-wrap';
      document.body.appendChild(wrap);
    }
    var el = document.createElement('div');
    el.className = 'yc-toast' + (type ? ' yc-toast--' + type : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }
  function modal(title, html, onOk) {
    var mask = document.createElement('div');
    mask.className = 'yc-modal-mask';
    mask.innerHTML = '<div class="yc-modal"><h3>' + title + '</h3><div class="yc-modal-body">' + html + '</div>' +
      '<div class="yc-modal-actions"><button class="yc-btn" data-act="cancel">取消</button>' +
      '<button class="yc-btn yc-btn--primary" data-act="ok">确定</button></div></div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask || (e.target.dataset && e.target.dataset.act === 'cancel')) mask.remove();
      if (e.target.dataset && e.target.dataset.act === 'ok') {
        if (!onOk || onOk(mask) !== false) mask.remove();
      }
    });
    return mask;
  }
  function countdown(el, seconds, onDone) {
    if (!el) return function () {};
    var end = Date.now() + seconds * 1000;
    var timer = setInterval(function () {
      var left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      var m = Math.floor(left / 60), s = left % 60;
      el.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      el.classList.toggle('yc-countdown--warn', left <= 600 && left > 120);
      el.classList.toggle('yc-countdown--danger', left <= 120);
      if (left <= 0) { clearInterval(timer); if (onDone) onDone(); }
    }, 1000);
    return function () { clearInterval(timer); };
  }
  function requireLogin(msg) {
    var u = getUser();
    if (u && u.loggedIn) return true;
    toast(msg || '请先登录后再操作', 'warning');
    setTimeout(function () { location.href = pageHref('p05-01.html') + '?from=' + encodeURIComponent(PAGE); }, 900);
    return false;
  }

  /* ---------- 暴露 ---------- */
  global.YC = {
    BASE: BASE, PAGE: PAGE,
    renderHeader: renderHeader, renderFooter: renderFooter,
    toggleTheme: toggleTheme, initTheme: initTheme, systemTheme: systemTheme,
    pageHref: pageHref, asset: asset, param: param,
    getUser: getUser, unreadCount: unreadCount, requireLogin: requireLogin,
    tag: tag, toast: toast, modal: modal, countdown: countdown,
    STATUS: STATUS
  };

  // DOM 就绪后注入导航页脚
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initTheme(); renderHeader(); renderFooter();
    });
  } else {
    initTheme(); renderHeader(); renderFooter();
  }
})(window);
