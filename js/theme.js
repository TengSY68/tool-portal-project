// Light/dark theme toggle, shared by every page.
// The theme is a data-theme attribute on <html>; css/styles.css swaps colours from it.
// This script is loaded in <head> (not deferred) so the right theme is set before the page paints.
(function () {
  'use strict';

  var KEY = 'theme';
  var root = document.documentElement;

  function readSaved() {
    try {
      var value = localStorage.getItem(KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch (e) {
      return null; // storage can be blocked; fall back to the default
    }
  }

  function save(theme) {
    try {
      localStorage.setItem(KEY, theme);
    } catch (e) {
      // ignore: the toggle still works for this visit
    }
  }

  var current = readSaved() || 'light'; // default is the light theme

  function apply() {
    root.setAttribute('data-theme', current);
    var button = document.getElementById('theme-toggle');
    if (button) {
      button.textContent = current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    }
  }

  apply();

  document.addEventListener('DOMContentLoaded', function () {
    var button = document.getElementById('theme-toggle');
    apply();
    if (!button) return;
    button.addEventListener('click', function () {
      current = current === 'dark' ? 'light' : 'dark';
      save(current);
      apply();
      document.dispatchEvent(new CustomEvent('themechange', { detail: current }));
    });
  });
})();
