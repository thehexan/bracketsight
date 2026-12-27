(function () {
  var root = document.documentElement;
  var key = 'bs-theme';
  var saved = null;
  try {
    saved = localStorage.getItem(key);
  } catch (e) {}
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.querySelector('[data-theme-toggle]');
    if (!b) return;
    var dark = function () {
      return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    };
    var label = function () {
      b.querySelector('[data-theme-name]').textContent = dark() ? 'Light' : 'Dark';
    };
    label();
    b.hidden = false;
    b.addEventListener('click', function () {
      root.dataset.theme = dark() ? 'light' : 'dark';
      try {
        localStorage.setItem(key, root.dataset.theme);
      } catch (e) {}
      label();
    });
  });
})();
