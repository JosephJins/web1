const Home = (function () {
  function render(container) {
    const ym = Util.todayYm();
    const list = Store.getState().transactions.filter((t) => t.date && t.date.slice(0, 7) === ym);
    const summary = Budget.computeSummary(list);
    const recent = Store.getState()
      .transactions.slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);

    container.innerHTML = `
      <section class="page-header">
        <h1>오늘의 현황판</h1>
        <p class="muted">${new Date().toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          weekday: 'long',
        })}</p>
      </section>
      <section class="summary-grid">
        ${summaryCard('이번달 수입', summary.income, 'income')}
        ${summaryCard('이번달 지출', summary.expense, 'expense')}
        ${summaryCard('이번달 저축', summary.saving, 'saving')}
        ${summaryCard('저축률', summary.savingRate.toFixed(1) + '%', 'rate')}
      </section>
      <section class="card">
        <div class="card-header"><h2>최근 거래</h2><a href="#/budget" class="btn btn-sm">가계부 열기 →</a></div>
        ${
          recent.length
            ? `<table class="tx-table"><tbody>${recent
                .map(
                  (t) => `
          <tr>
            <td>${t.date}</td>
            <td>${Util.escapeHtml(t.content)}</td>
            <td class="num ${amountClass(t.major)}">${Util.formatWon(t.amount)}</td>
            <td class="muted">${t.major}${t.sub ? ' · ' + t.sub : ''}</td>
          </tr>`
                )
                .join('')}</tbody></table>`
            : `<p class="muted">아직 등록된 거래가 없습니다. 가계부에서 첫 거래를 추가해보세요.</p>`
        }
      </section>
      <section class="card placeholder-card">
        <h2>다음 기능</h2>
        <p class="muted">이 대시보드는 계속 확장될 예정입니다. 새 기능이 추가되면 좌측 메뉴에 등록되고, 여기서 요약이 보여집니다.</p>
      </section>
    `;
  }

  function amountClass(major) {
    const g = Categories.groupOf(major);
    if (g === 'income') return 'amt-income';
    if (g === 'saving') return 'amt-saving';
    return 'amt-expense';
  }

  function summaryCard(label, value, kind) {
    const display = typeof value === 'number' ? Util.formatWon(value) : value;
    return `<div class="summary-card ${kind}"><div class="summary-label">${label}</div><div class="summary-value">${display}</div></div>`;
  }

  return { render };
})();
