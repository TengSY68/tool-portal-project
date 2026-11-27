// Canvas drawing and interaction for the shortest path tool.
// The maths lives in dijkstra.js; this file only draws and handles taps/clicks.
(function () {
  'use strict';

  var NODE_RADIUS = 20;
  var HIT_RADIUS = 26;   // a bit bigger than the drawn circle so fingers can hit it
  var LINK_HIT = 14;

  var canvas = document.getElementById('network');
  var ctx = canvas.getContext('2d');
  var wrap = canvas.parentElement;

  var hintEl = document.getElementById('hint');
  var resultEl = document.getElementById('result');
  var summaryEl = document.getElementById('summary');
  var modeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-mode]'));

  var dialog = document.getElementById('link-dialog');
  var linkForm = document.getElementById('link-form');
  var linkInput = document.getElementById('link-distance');
  var linkError = document.getElementById('link-error');

  var HINTS = {
    'add-node': 'Tap an empty spot to add a place.',
    'add-link': 'Tap one place, then another, to link them.',
    'set-start': 'Tap the place where the route starts.',
    'set-end': 'Tap the place where the route ends.',
    'move': 'Drag a place to move it.',
    'delete': 'Tap a place or a link to delete it.'
  };

  // Positions are stored as fractions (0 to 1) of the canvas size,
  // so the drawing keeps its shape when the screen size changes.
  var nodes = [];        // { id, fx, fy }
  var edges = [];        // { a, b, w }
  var startId = null;
  var endId = null;
  var result = null;     // { path, distance } after "Find shortest path"
  var mode = 'add-node';
  var pendingFrom = null; // first node picked while adding a link
  var pendingLink = null; // { a, b } while the distance dialog is open
  var dragging = null;
  var width = 0;
  var height = 0;

  // ----- helpers -----

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function labelFor(n) {
    // A..Z, then AA, AB, ...
    var s = '';
    n += 1;
    while (n > 0) {
      var r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function nextLabel() {
    var i = 0;
    for (;;) {
      var label = labelFor(i);
      if (!findNode(label)) return label;
      i += 1;
    }
  }

  function findNode(id) {
    for (var i = 0; i < nodes.length; i++) if (nodes[i].id === id) return nodes[i];
    return null;
  }

  function px(node) { return { x: node.fx * width, y: node.fy * height }; }

  function nodeAt(x, y) {
    for (var i = nodes.length - 1; i >= 0; i--) {
      var p = px(nodes[i]);
      var dx = x - p.x, dy = y - p.y;
      if (dx * dx + dy * dy <= HIT_RADIUS * HIT_RADIUS) return nodes[i];
    }
    return null;
  }

  function distToSegment(x, y, p, q) {
    var dx = q.x - p.x, dy = q.y - p.y;
    var len2 = dx * dx + dy * dy;
    var t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / len2));
    var cx = p.x + t * dx, cy = p.y + t * dy;
    return Math.hypot(x - cx, y - cy);
  }

  function edgeAt(x, y) {
    for (var i = edges.length - 1; i >= 0; i--) {
      var a = findNode(edges[i].a), b = findNode(edges[i].b);
      if (distToSegment(x, y, px(a), px(b)) <= LINK_HIT) return edges[i];
    }
    return null;
  }

  function findEdge(a, b) {
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return e;
    }
    return null;
  }

  function formatNumber(n) {
    return String(Math.round(n * 1000) / 1000);
  }

  function pointerPos(evt) {
    var rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  // ----- drawing -----

  function resize() {
    var rect = wrap.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function pathEdgeSet() {
    var set = {};
    if (result) {
      for (var i = 0; i + 1 < result.path.length; i++) {
        set[result.path[i] + '|' + result.path[i + 1]] = true;
        set[result.path[i + 1] + '|' + result.path[i]] = true;
      }
    }
    return set;
  }

  function draw() {
    var c = {
      surface: cssVar('--surface'), text: cssVar('--text'), muted: cssVar('--muted'),
      border: cssVar('--border'), accent: cssVar('--accent'), path: cssVar('--path'),
      start: cssVar('--start'), end: cssVar('--end'), onMark: cssVar('--on-mark'),
      bg: cssVar('--bg')
    };
    ctx.clearRect(0, 0, width, height);
    ctx.font = '600 14px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var onPath = pathEdgeSet();

    // links
    edges.forEach(function (e) {
      var p = px(findNode(e.a)), q = px(findNode(e.b));
      var highlight = onPath[e.a + '|' + e.b];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.lineWidth = highlight ? 5 : 2;
      ctx.strokeStyle = highlight ? c.path : c.muted;
      ctx.stroke();
    });

    // distance labels (drawn on a small background so they stay readable)
    edges.forEach(function (e) {
      var p = px(findNode(e.a)), q = px(findNode(e.b));
      var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
      var text = formatNumber(e.w);
      var w = ctx.measureText(text).width + 12;
      ctx.fillStyle = c.bg;
      ctx.strokeStyle = onPath[e.a + '|' + e.b] ? c.path : c.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(mx - w / 2, my - 11, w, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.text;
      ctx.fillText(text, mx, my);
    });

    // nodes
    var pathNodes = {};
    if (result) result.path.forEach(function (id) { pathNodes[id] = true; });
    nodes.forEach(function (n) {
      var p = px(n);
      var fill = c.bg, textColor = c.text, stroke = c.text, lw = 2;
      if (n.id === startId) { fill = c.start; textColor = c.onMark; stroke = c.start; }
      else if (n.id === endId) { fill = c.end; textColor = c.onMark; stroke = c.end; }
      if (pathNodes[n.id]) { stroke = c.path; lw = 4; }
      if (n.id === pendingFrom || (pendingLink && (n.id === pendingLink.a || n.id === pendingLink.b))) {
        stroke = c.accent; lw = 4;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, NODE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(n.id, p.x, p.y);
    });
  }

  // ----- text output -----

  function updateSummary() {
    if (nodes.length === 0) {
      summaryEl.textContent = '';
      return;
    }
    var links = edges.map(function (e) { return e.a + '–' + e.b + ' (' + formatNumber(e.w) + ')'; });
    summaryEl.textContent = 'Places: ' + nodes.map(function (n) { return n.id; }).join(', ') +
      '. Links: ' + (links.length ? links.join(', ') : 'none') + '.' +
      (startId ? ' Start: ' + startId + '.' : '') + (endId ? ' End: ' + endId + '.' : '');
  }

  function setResultText(text) {
    resultEl.textContent = text;
  }

  function changed() {
    // Any edit makes an old result out of date.
    result = null;
    setResultText('Network changed. Press "Find shortest path" to update the result.');
    updateSummary();
    draw();
  }

  // ----- modes -----

  function setMode(next) {
    mode = next;
    pendingFrom = null;
    modeButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false');
    });
    canvas.classList.toggle('is-move', mode === 'move');
    hintEl.textContent = HINTS[mode];
    draw();
  }

  modeButtons.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  // ----- canvas input (pointer events work for mouse, touch and pen) -----

  canvas.addEventListener('pointerdown', function (evt) {
    if (pendingLink) return;
    var pos = pointerPos(evt);
    var node = nodeAt(pos.x, pos.y);

    if (mode === 'add-node') {
      if (node) return;
      var margin = NODE_RADIUS + 4;
      var x = Math.max(margin, Math.min(width - margin, pos.x));
      var y = Math.max(margin, Math.min(height - margin, pos.y));
      nodes.push({ id: nextLabel(), fx: x / width, fy: y / height });
      changed();
    } else if (mode === 'add-link') {
      if (!node) { pendingFrom = null; hintEl.textContent = HINTS[mode]; draw(); return; }
      if (!pendingFrom) {
        pendingFrom = node.id;
        hintEl.textContent = 'Now tap the second place.';
        draw();
      } else if (pendingFrom === node.id) {
        pendingFrom = null;
        hintEl.textContent = HINTS[mode];
        draw();
      } else {
        openLinkDialog(pendingFrom, node.id);
        pendingFrom = null;
      }
    } else if (mode === 'set-start') {
      if (!node) return;
      startId = node.id === endId ? null : node.id;
      if (node.id === endId) endId = null;
      changed();
    } else if (mode === 'set-end') {
      if (!node) return;
      endId = node.id === startId ? null : node.id;
      if (node.id === startId) startId = null;
      changed();
    } else if (mode === 'delete') {
      if (node) {
        nodes = nodes.filter(function (n) { return n.id !== node.id; });
        edges = edges.filter(function (e) { return e.a !== node.id && e.b !== node.id; });
        if (startId === node.id) startId = null;
        if (endId === node.id) endId = null;
        changed();
      } else {
        var edge = edgeAt(pos.x, pos.y);
        if (edge) {
          edges = edges.filter(function (e) { return e !== edge; });
          changed();
        }
      }
    } else if (mode === 'move') {
      if (!node) return;
      dragging = node;
      canvas.setPointerCapture(evt.pointerId);
    }
  });

  canvas.addEventListener('pointermove', function (evt) {
    if (!dragging) return;
    var pos = pointerPos(evt);
    var margin = NODE_RADIUS + 4;
    dragging.fx = Math.max(margin, Math.min(width - margin, pos.x)) / width;
    dragging.fy = Math.max(margin, Math.min(height - margin, pos.y)) / height;
    draw();
  });

  function endDrag(evt) {
    if (!dragging) return;
    dragging = null;
    if (evt && canvas.hasPointerCapture && canvas.hasPointerCapture(evt.pointerId)) {
      canvas.releasePointerCapture(evt.pointerId);
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ----- distance dialog -----

  function openLinkDialog(a, b) {
    pendingLink = { a: a, b: b };
    var existing = findEdge(a, b);
    document.getElementById('link-title').textContent =
      'Distance between ' + a + ' and ' + b + (existing ? ' (replaces ' + formatNumber(existing.w) + ')' : '');
    linkInput.value = existing ? existing.w : '';
    linkError.textContent = '';
    draw();
    dialog.showModal();
    linkInput.focus();
  }

  function closeLinkDialog() {
    pendingLink = null;
    if (dialog.open) dialog.close();
    hintEl.textContent = HINTS[mode];
    draw();
  }

  linkForm.addEventListener('submit', function (evt) {
    evt.preventDefault();
    var value = Number(linkInput.value);
    if (linkInput.value.trim() === '' || !isFinite(value) || value <= 0) {
      linkError.textContent = 'Enter a number greater than 0.';
      linkInput.focus();
      return;
    }
    var link = pendingLink;
    var existing = findEdge(link.a, link.b);
    if (existing) existing.w = value;
    else edges.push({ a: link.a, b: link.b, w: value });
    closeLinkDialog();
    changed();
  });

  document.getElementById('link-cancel').addEventListener('click', closeLinkDialog);
  dialog.addEventListener('cancel', function (evt) { evt.preventDefault(); closeLinkDialog(); });

  // ----- actions -----

  document.getElementById('find').addEventListener('click', function () {
    if (!startId || !endId) {
      result = null;
      setResultText('Set both a start and an end first (use the "Set start" and "Set end" buttons).');
      draw();
      return;
    }
    var found = Dijkstra.shortestPath(edges, startId, endId);
    if (!found) {
      result = null;
      setResultText('No route exists between ' + startId + ' and ' + endId + '. Try adding more links.');
    } else {
      result = found;
      setResultText('Shortest path: ' + found.path.join(' → ') + '. Total distance: ' + formatNumber(found.distance) + '.');
    }
    draw();
  });

  document.getElementById('clear').addEventListener('click', function () {
    nodes = [];
    edges = [];
    startId = endId = null;
    result = null;
    pendingFrom = null;
    setResultText('Add some places and links, set a start and an end, then press "Find shortest path".');
    updateSummary();
    setMode('add-node');
  });

  document.getElementById('example').addEventListener('click', function () {
    // A small network whose shortest path from A to E is A, C, D, E (distance 9).
    nodes = [
      { id: 'A', fx: 0.10, fy: 0.50 },
      { id: 'B', fx: 0.35, fy: 0.18 },
      { id: 'C', fx: 0.35, fy: 0.82 },
      { id: 'D', fx: 0.65, fy: 0.55 },
      { id: 'E', fx: 0.90, fy: 0.30 }
    ];
    edges = [
      { a: 'A', b: 'B', w: 4 },
      { a: 'A', b: 'C', w: 2 },
      { a: 'B', b: 'D', w: 5 },
      { a: 'C', b: 'D', w: 3 },
      { a: 'B', b: 'E', w: 8 },
      { a: 'D', b: 'E', w: 4 }
    ];
    startId = 'A';
    endId = 'E';
    pendingFrom = null;
    changed();
    setResultText('Example loaded. Press "Find shortest path" to see the result.');
  });

  document.addEventListener('themechange', draw);

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(wrap);
  } else {
    window.addEventListener('resize', resize);
  }

  setMode('add-node');
  resize();
})();
