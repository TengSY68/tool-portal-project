// Shortest path logic (Dijkstra's algorithm): no drawing, so it can be tested on its own.
// Dijkstra's algorithm always extends the cheapest route found so far, which
// guarantees the first time it reaches the end node, that route is the shortest.
(function (root) {
  'use strict';

  // edges: [{ a: 'A', b: 'B', w: 4 }, ...]. Links work in both directions.
  // Returns { path: ['A', 'C', 'D'], distance: 7 }, or null when no route exists.
  function shortestPath(edges, start, end) {
    var neighbours = {};
    function link(from, to, w) {
      (neighbours[from] = neighbours[from] || []).push({ to: to, w: w });
    }
    edges.forEach(function (e) {
      link(e.a, e.b, e.w);
      link(e.b, e.a, e.w);
    });

    var dist = {};
    var prev = {};
    var done = {};
    dist[start] = 0;

    for (;;) {
      // pick the unfinished node with the smallest known distance
      var u = null;
      for (var id in dist) {
        if (!done[id] && (u === null || dist[id] < dist[u])) u = id;
      }
      if (u === null) return null; // nothing left to explore: no route
      if (u === end) break;
      done[u] = true;
      (neighbours[u] || []).forEach(function (n) {
        var d = dist[u] + n.w;
        if (dist[n.to] === undefined || d < dist[n.to]) {
          dist[n.to] = d;
          prev[n.to] = u;
        }
      });
    }

    var path = [end];
    while (path[0] !== start) path.unshift(prev[path[0]]);
    return { path: path, distance: dist[end] };
  }

  var api = { shortestPath: shortestPath };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api; // Node, for tests
  } else {
    root.Dijkstra = api; // browser
  }
})(typeof self !== 'undefined' ? self : this);
