/* ============================================================
   p01.js — 首页 P01 交互
   负责人：吴迪
   区块：P01-02 实时数据看板 / P01-03 星标看板 / P01-04 公告轮播
   ============================================================ */

(function () {
  'use strict';
  var YC = window.YC;
  if (!YC) return;

  /* ---------- P01-04 公告轮播 ---------- */
  var notices = (window.YC_DATA && window.YC_DATA.notices) || [];
  var featured = ['CW-GG-002', 'CW-GG-005', 'CW-GG-001', 'CW-GG-004'];
  var slides = featured.map(function (id) {
    return notices.filter(function (n) { return n.id === id; })[0];
  }).filter(Boolean);
  if (slides.length === 0) slides = notices.slice(0, 4);

  var track = document.getElementById('notice-track');
  var dots = document.getElementById('notice-dots');
  var idx = 0, timer = null;

  if (track && slides.length) {
    track.innerHTML = slides.map(function (n) {
      return '<a class="yc-carousel-slide p01-notice-slide" href="pages/p04-01.html?id=' + n.id + '" data-id="' + n.id + '">' +
        '<span class="p01-notice-label">平台公告 · ' + n.category + '</span>' +
        '<span class="p01-notice-title">' + n.title + '</span>' +
        '<span class="p01-notice-summary">' + n.summary + '　[查看详情 →]</span>' +
        '</a>';
    }).join('');
    dots.innerHTML = slides.map(function (_, i) {
      return '<button class="yc-carousel-dot' + (i === 0 ? ' is-active' : '') + '" data-i="' + i + '" aria-label="第' + (i + 1) + '条公告"></button>';
    }).join('');

    function go(i) {
      idx = (i + slides.length) % slides.length;
      track.style.transform = 'translateX(-' + (idx * 100) + '%)';
      Array.prototype.forEach.call(dots.children, function (d, j) {
        d.classList.toggle('is-active', j === idx);
      });
    }
    function play() {
      stop();
      timer = setInterval(function () { go(idx + 1); }, 5000);
    }
    function stop() { if (timer) clearInterval(timer); }

    document.getElementById('notice-prev').addEventListener('click', function () { go(idx - 1); play(); });
    document.getElementById('notice-next').addEventListener('click', function () { go(idx + 1); play(); });
    Array.prototype.forEach.call(dots.children, function (d) {
      d.addEventListener('click', function () { go(+d.dataset.i); play(); });
    });
    track.addEventListener('mouseenter', stop);
    track.addEventListener('mouseleave', play);
    track.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-id]');
      if (a) YC.markNoticeRead(a.dataset.id);
    });
    play();
  }

  /* ---------- P01-02 实时数据看板 ---------- */
  var statList = document.getElementById('stat-list');
  if (statList) {
    var codes = ['KJ-J01', 'KJ-J02', 'KJ-J12']; // 一教、二教、新太阳
    statList.innerHTML = codes.map(function (code) {
      var sp = YC.getSpace(code);
      var c = YC.countBySpace(code);
      return '<a class="p01-stat" data-level="' + c.level + '" href="pages/p02-01.html?space=' + code + '">' +
        '<span class="p01-stat-name">' + (sp ? sp.name : code) + '</span>' +
        '<span class="p01-stat-count"><strong>' + c.free + '</strong><span>空余座</span></span>' +
        '<span class="p01-stat-meta">拥挤度 ' + c.level +
          '<span class="p01-stat-bar"><i style="width:' + c.rate + '%"></i></span>' +
          '<span class="yc-faint">' + c.total + ' 座</span></span>' +
        '</a>';
    }).join('');
  }

  /* ---------- P01-03 星标空间看板 ---------- */
  var starList = document.getElementById('star-list');
  if (starList) {
    var stars = YC.getStars();
    if (!stars.length) {
      starList.innerHTML = '<div class="p01-star-empty">还没有星标空间，<a href="pages/p05-03.html">去设置 →</a></div>';
    } else {
      starList.innerHTML = stars.map(function (id) {
        var s = YC.getSeat(id);
        if (!s) return '';
        return '<div class="p01-star">' +
          '<div><div class="p01-star-id">' + s.seat_id + '</div>' +
          '<div class="p01-star-space">' + (s.parent_name || s.space_name) + '</div></div>' +
          '<div class="p01-star-bottom">' + YC.tag(s.status) +
          '<a class="yc-btn yc-btn--sm yc-btn--primary" href="pages/p02-03.html?seat=' + s.seat_id + '">预约</a></div>' +
          '</div>';
      }).join('');
    }
  }
})();
