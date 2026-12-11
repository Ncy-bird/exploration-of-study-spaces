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

  /* ---------- 星空背景配置（深色主题；数据驱动，改一个常量即可换形态） ----------
     · STARFIELD_ENABLED：总开关。true=注入星图（方案B）；false=不注入，退回纯 CSS 渐变（方案A）
     · STAR_MAP_MODE：形态开关。当前 'galaxy-band'（银河密集带）；
       'constellation' 为旧版星座连线图，保留可随时切回。想换形态把这里改成对应键名即可，渲染函数无需改动
     · 坐标为 0-100 百分比；确定性伪随机保证每次刷新星点位置一致（闪烁才稳定不跳）
  */
  var STARFIELD_ENABLED = true;
  var STAR_MAP_MODE = 'galaxy-band';
  var STAR_MAPS = {
    /* 第三版：银河密集带 —— 星点沿一条斜向曲线密集分布，越靠带心越亮越密，无连线 */
    'galaxy-band': {
      viewBox: '0 0 100 100',
      preserveAspectRatio: 'xMidYMid slice',
      band: {
        from: [6, 88], to: [96, 14],  // 星带走向：左下 → 右上
        width: 11,                    // 带的半宽（百分比）
        wave: { amp: 5, freq: 0.09 }, // 叠加的正弦弯曲，让星带自然
        core: 190,                    // 带内星点数（密集）
        halo: 70                      // 带外周稀疏散星数
      }
    },
    /* 旧版保留：星座 + 散星（含连线），需要时把 STAR_MAP_MODE 改成 'constellation' 即可 */
    constellation: {
      viewBox: '0 0 100 100',
      preserveAspectRatio: 'xMidYMid slice',
      constellations: [
        { stars: [[22,30],[28,26],[34,27],[39,32],[45,34],[50,40],[55,38]],
          links: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]], bright: [0,3,6] },
        { stars: [[70,22],[78,24],[69,34],[74,35],[79,36],[68,48],[80,50]],
          links: [[0,1],[0,2],[1,4],[2,3],[3,4],[2,5],[4,6],[5,6]], bright: [2,3,4] },
        { stars: [[30,62],[38,70],[46,61],[54,70],[62,60]],
          links: [[0,1],[1,2],[2,3],[3,4]], bright: [2] }
      ],
      scatter: [
        [12,18,.28,-.4],[18,44,.22,-1.7],[26,12,.30,-2.3],[40,16,.24,-.9],
        [48,48,.20,-3.1],[58,20,.26,-1.2],[84,30,.28,-2.6],[88,56,.22,-.6],
        [64,76,.30,-1.9],[36,84,.24,-2.8],[16,72,.26,-1.4],[74,68,.20,-3.4]
      ]
    }
  };

  // 确定性伪随机（线性同余），保证星点位置每次刷新一致
  function seededRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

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

  /* ---------- 星空渲染 ---------- */
  function starSVG(cfg) {
    var p = ['<svg class="yc-starfield-svg" viewBox="' + cfg.viewBox +
      '" preserveAspectRatio="' + cfg.preserveAspectRatio + '" aria-hidden="true" focusable="false">'];
    if (cfg.band) {
      // 银河密集带：沿曲线生成星点，带心附近更亮更大
      var b = cfg.band, rnd = seededRandom(20261212);
      var dx = b.to[0] - b.from[0], dy = b.to[1] - b.from[1];
      var len = Math.sqrt(dx * dx + dy * dy), nx = -dy / len, ny = dx / len;  // 法线方向
      function emit(count, spread, coreMode) {
        for (var i = 0; i < count; i++) {
          var t = rnd();
          var off = (rnd() + rnd() + rnd() - 1.5) * spread;  // 近似正态，聚集在带心
          var cx = b.from[0] + dx * t, cy = b.from[1] + dy * t;
          var wx = nx * Math.sin(t * Math.PI * 2 / b.wave.freq * 0.1) * b.wave.amp;
          var wy = ny * Math.sin(t * Math.PI * 2 / b.wave.freq * 0.1) * b.wave.amp;
          var x = cx + nx * off + wx, y = cy + ny * off + wy;
          if (x < -2 || x > 102 || y < -2 || y > 102) continue;
          var near = 1 - Math.min(1, Math.abs(off) / spread);  // 0..1，越近带心越大
          var r = coreMode ? (.07 + near * .22 + rnd() * .09) : (.06 + rnd() * .12);
          var bright = coreMode && near > .62 && rnd() > .45;
          p.push('<circle class="yc-star' + (bright ? ' yc-star--bright' : '') +
            '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(2) +
            '" style="--d:-' + (rnd() * 6).toFixed(2) + 's"/>');
        }
      }
      emit(b.core, b.width, true);   // 带内密集星
      emit(b.halo, b.width * 2.6, false);  // 带外稀疏散星
    } else {
      // 旧版星座连线图
      cfg.constellations.forEach(function (c) {
        c.links.forEach(function (l) {
          var a = c.stars[l[0]], bb = c.stars[l[1]];
          p.push('<line class="yc-star-line" x1="' + a[0] + '" y1="' + a[1] +
            '" x2="' + bb[0] + '" y2="' + bb[1] + '"/>');
        });
        c.stars.forEach(function (s, i) {
          var bright = (c.bright || []).indexOf(i) >= 0;
          p.push('<circle class="yc-star' + (bright ? ' yc-star--bright' : '') +
            '" cx="' + s[0] + '" cy="' + s[1] + '" r="' + (bright ? .7 : .45) +
            '" style="--d:-' + (i * .37).toFixed(2) + 's"/>');
        });
      });
      cfg.scatter.forEach(function (s) {
        p.push('<circle class="yc-star yc-star--scatter" cx="' + s[0] + '" cy="' + s[1] +
          '" r="' + s[2] + '" style="--d:' + s[3] + 's"/>');
      });
    }
    p.push('</svg>');
    return p.join('');
  }
  function renderStarfield() {
    if (!STARFIELD_ENABLED || !STAR_MAPS[STAR_MAP_MODE]) return;   // 方案A：不注入任何节点
    if (document.getElementById('yc-starfield')) return;           // 幂等，防止重复注入
    var w = document.createElement('div');
    w.id = 'yc-starfield';
    w.className = 'yc-starfield';
    w.setAttribute('aria-hidden', 'true');
    w.innerHTML = starSVG(STAR_MAPS[STAR_MAP_MODE]);
    document.body.insertBefore(w, document.body.firstChild);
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
    renderHeader: renderHeader, renderFooter: renderFooter, renderStarfield: renderStarfield,
    toggleTheme: toggleTheme, initTheme: initTheme, systemTheme: systemTheme,
    pageHref: pageHref, asset: asset, param: param,
    getUser: getUser, unreadCount: unreadCount, requireLogin: requireLogin,
    tag: tag, toast: toast, modal: modal, countdown: countdown,
    STATUS: STATUS
  };

  // DOM 就绪后注入导航页脚与星图
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initTheme(); renderHeader(); renderFooter(); renderStarfield();
    });
  } else {
    initTheme(); renderHeader(); renderFooter(); renderStarfield();
  }
})(window);
