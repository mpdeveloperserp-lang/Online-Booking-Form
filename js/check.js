// Runs even when the page is opened straight from a folder, where browsers block the app itself.
document.addEventListener('DOMContentLoaded', function () {
  if (location.protocol !== 'file:') return;
  var box = document.getElementById('app');
  var add = function (tag, text) { var n = document.createElement(tag); n.textContent = text; box.appendChild(n); };
  box.textContent = ''; box.className = 'login stack';
  add('h1', 'Open this from the website address');
  add('p', 'This page cannot run from a folder on your computer. Finish the Firebase steps in README.md, upload the website folder to GitHub Pages, then open the https address.');
  add('p', 'Staff start at the main address. Customers use the private link that staff create.');
});
