const Util = (function () {
  function formatWon(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('ko-KR') + '원';
  }

  function formatYm(ym) {
    const [y, m] = ym.split('-');
    return `${y}년 ${Number(m)}월`;
  }

  function todayYm() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function todayDate() {
    const d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function shiftYm(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function daysInMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  }

  function downloadBlob(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function preserveFocus(container, updateFn) {
    const active = document.activeElement;
    let restore = null;
    if (active && container.contains(active) && active.id) {
      restore = { id: active.id, start: active.selectionStart, end: active.selectionEnd };
    }
    updateFn();
    if (restore) {
      const el = document.getElementById(restore.id);
      if (el) {
        el.focus();
        if (typeof el.setSelectionRange === 'function' && restore.start != null) {
          try {
            el.setSelectionRange(restore.start, restore.end);
          } catch (e) {
            /* input type not selectable, ignore */
          }
        }
      }
    }
  }

  return { formatWon, formatYm, todayYm, todayDate, shiftYm, daysInMonth, escapeHtml, downloadBlob, preserveFocus };
})();
