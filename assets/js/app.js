(function () {
  function router() {
    const hash = location.hash || '#/home';
    document.querySelectorAll('.nav-link').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === hash);
    });
    const view = document.getElementById('view');
    if (hash === '#/budget') Budget.render(view);
    else Home.render(view);
  }

  window.addEventListener('hashchange', router);
  window.addEventListener('DOMContentLoaded', router);
})();
