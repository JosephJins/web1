const Budget = (function () {
  let currentYm = Util.todayYm();
  let editingId = null;
  let filters = { text: '', major: '', payment: '' };
  let sort = { key: 'date', dir: 'desc' };
  let expandedMajors = new Set();
  let root = null;

  // ---------- data helpers ----------

  function monthTransactions(ym) {
    return Store.getState().transactions.filter((t) => t.date && t.date.slice(0, 7) === ym);
  }

  function computeSummary(list) {
    let income = 0,
      saving = 0,
      fixed = 0,
      variable = 0;
    list.forEach((t) => {
      const g = Categories.groupOf(t.major);
      const amt = Number(t.amount) || 0;
      if (g === 'income') income += amt;
      else if (g === 'saving') saving += amt;
      else if (g === 'fixed') fixed += amt;
      else if (g === 'variable') variable += amt;
    });
    const expense = fixed + variable;
    const balance = income - expense - saving;
    const savingRate = income > 0 ? (saving / income) * 100 : 0;
    return { income, saving, fixed, variable, expense, balance, savingRate };
  }

  function paymentBreakdown(list) {
    const map = {};
    list.forEach((t) => {
      if (!Categories.isExpense(t.major)) return;
      const p = t.payment || '미지정';
      map[p] = (map[p] || 0) + (Number(t.amount) || 0);
    });
    return map;
  }

  function tagBreakdown(list) {
    const map = {};
    list.forEach((t) => {
      const tag = t.tag || '(없음)';
      map[tag] = (map[tag] || 0) + (Number(t.amount) || 0);
    });
    return map;
  }

  function categoryBreakdown(list) {
    const majors = {};
    list.forEach((t) => {
      if (!Categories.isExpense(t.major)) return;
      if (!majors[t.major]) majors[t.major] = { total: 0, subs: {} };
      majors[t.major].total += Number(t.amount) || 0;
      const subKey = t.sub || '(미지정)';
      majors[t.major].subs[subKey] = (majors[t.major].subs[subKey] || 0) + (Number(t.amount) || 0);
    });
    return Object.entries(majors)
      .map(([name, data]) => ({ name, total: data.total, subs: data.subs }))
      .sort((a, b) => b.total - a.total);
  }

  function amountClass(major) {
    const g = Categories.groupOf(major);
    if (g === 'income') return 'amt-income';
    if (g === 'saving') return 'amt-saving';
    return 'amt-expense';
  }

  function defaultDateForMonth(ym) {
    return ym === Util.todayYm() ? Util.todayDate() : ym + '-01';
  }

  function filteredSortedList() {
    let list = monthTransactions(currentYm);
    if (filters.text) {
      const q = filters.text.toLowerCase();
      list = list.filter(
        (t) => (t.content || '').toLowerCase().includes(q) || (t.memo || '').toLowerCase().includes(q)
      );
    }
    if (filters.major) list = list.filter((t) => t.major === filters.major);
    if (filters.payment) list = list.filter((t) => t.payment === filters.payment);
    list = list.slice().sort((a, b) => {
      const av = sort.key === 'amount' ? Number(a.amount) : a.date;
      const bv = sort.key === 'amount' ? Number(b.amount) : b.date;
      if (av < bv) return sort.dir === 'asc' ? -1 : 1;
      if (av > bv) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }

  // ---------- render: shell ----------

  function render(container) {
    root = container;
    root.innerHTML = shellTemplate();
    renderStats();
    renderTable();
    bindStaticEvents();
  }

  function refreshAll() {
    renderStats();
    renderTable();
  }

  function shellTemplate() {
    return `
      <section class="page-header budget-header">
        <div class="month-nav">
          <button id="ym-prev" class="btn btn-sm" aria-label="이전 달">◀</button>
          <h1>${Util.formatYm(currentYm)} 가계부</h1>
          <button id="ym-next" class="btn btn-sm" aria-label="다음 달">▶</button>
        </div>
      </section>
      <div id="budget-stats"></div>
      <div class="card">
        <h2>${editingId ? '거래 수정' : '거래 추가'}</h2>
        <div id="tx-form-wrap">${formTemplate()}</div>
      </div>
      <div class="card">
        <div class="card-header">
          <h2>거래 내역</h2>
          <div class="io-buttons">
            <button id="export-csv-btn" class="btn btn-sm">CSV 내보내기</button>
            <button id="export-json-btn" class="btn btn-sm">전체 백업(JSON)</button>
            <label class="btn btn-sm file-btn">백업 불러오기<input type="file" id="import-json-file" accept="application/json" hidden></label>
            <button id="toggle-paste-import" class="btn btn-sm">시트에서 붙여넣기</button>
          </div>
        </div>
        <div id="paste-import-box" hidden>
          <p class="muted">구글 시트의 <b>날짜, 내용, 금액, 대분류, 소분류, 지출방법, 태그</b> 열 범위를 그대로 복사해 붙여넣으세요. 날짜는 <code>1/15</code> 또는 <code>2026-01-15</code> 형식을 인식합니다.</p>
          <textarea id="paste-import-text" rows="5" placeholder="1/15&#9;스타벅스&#9;5000&#9;카페&#9;커피/음료&#9;신용카드&#9;소비"></textarea>
          <button id="paste-import-btn" class="btn btn-primary btn-sm">가져오기</button>
        </div>
        <div id="budget-table-wrap"></div>
      </div>
    `;
  }

  function bindStaticEvents() {
    document.getElementById('ym-prev').addEventListener('click', () => {
      currentYm = Util.shiftYm(currentYm, -1);
      render(root);
    });
    document.getElementById('ym-next').addEventListener('click', () => {
      currentYm = Util.shiftYm(currentYm, 1);
      render(root);
    });

    const form = document.getElementById('tx-form');
    form.addEventListener('submit', onFormSubmit);
    document.getElementById('tf-major').addEventListener('change', (e) => {
      const subs = Categories.subsOf(e.target.value);
      document.getElementById('tf-sub').innerHTML = subs.map((s) => `<option value="${s}">${s}</option>`).join('');
    });
    const cancelBtn = document.getElementById('tf-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        editingId = null;
        render(root);
      });
    }

    document.getElementById('export-csv-btn').addEventListener('click', exportCsv);
    document.getElementById('export-json-btn').addEventListener('click', exportJson);
    document.getElementById('import-json-file').addEventListener('change', (e) => {
      if (e.target.files[0]) importJsonFile(e.target.files[0]);
    });
    document.getElementById('toggle-paste-import').addEventListener('click', () => {
      const box = document.getElementById('paste-import-box');
      box.hidden = !box.hidden;
    });
    document.getElementById('paste-import-btn').addEventListener('click', () => {
      const text = document.getElementById('paste-import-text').value;
      const result = importPastedRows(text, currentYm);
      alert(
        `${result.added}건 가져왔습니다.` +
          (result.unknownCategory ? ` (분류를 확인하지 못한 항목 ${result.unknownCategory}건은 '기타'로 표기됩니다)` : '')
      );
      if (result.added) render(root);
    });
  }

  // ---------- render: form ----------

  function formTemplate() {
    const editing = editingId ? Store.getState().transactions.find((t) => t.id === editingId) : null;
    const defaultMajor = (Categories.byName('식비') || Categories.LIST[0]).name;
    const major = editing ? editing.major : defaultMajor;
    const subs = Categories.subsOf(major);
    return `
      <form id="tx-form" class="tx-form">
        <input type="hidden" id="tf-editing-id" value="${editing ? editing.id : ''}">
        <div class="form-row">
          <label>날짜<input required type="date" id="tf-date" value="${editing ? editing.date : defaultDateForMonth(currentYm)}"></label>
          <label class="grow">내용<input required type="text" id="tf-content" placeholder="예: 스타벅스" value="${editing ? Util.escapeHtml(editing.content) : ''}"></label>
          <label>금액<input required type="number" min="0" id="tf-amount" placeholder="0" value="${editing ? editing.amount : ''}"></label>
        </div>
        <div class="form-row">
          <label>대분류
            <select id="tf-major">
              ${Categories.LIST.map((c) => `<option value="${c.name}" ${c.name === major ? 'selected' : ''}>${Categories.groupLabel(c.group)} · ${c.name}</option>`).join('')}
            </select>
          </label>
          <label>소분류
            <select id="tf-sub">
              ${subs.map((s) => `<option value="${s}" ${editing && editing.sub === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label>지출방법
            <select id="tf-payment">
              ${Categories.PAYMENT_METHODS.map((p) => `<option value="${p}" ${editing && editing.payment === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </label>
          <label>태그
            <select id="tf-tag">
              <option value="">(없음)</option>
              ${Categories.TAGS.map((t) => `<option value="${t}" ${editing && editing.tag === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="form-row">
          <label class="grow">메모<input type="text" id="tf-memo" placeholder="선택 입력" value="${editing ? Util.escapeHtml(editing.memo || '') : ''}"></label>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${editing ? '수정 저장' : '거래 추가'}</button>
          ${editing ? `<button type="button" id="tf-cancel" class="btn">취소</button>` : ''}
        </div>
      </form>
    `;
  }

  function onFormSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('tf-editing-id').value;
    const tx = {
      date: document.getElementById('tf-date').value,
      content: document.getElementById('tf-content').value.trim(),
      amount: Number(document.getElementById('tf-amount').value),
      major: document.getElementById('tf-major').value,
      sub: document.getElementById('tf-sub').value,
      payment: document.getElementById('tf-payment').value,
      tag: document.getElementById('tf-tag').value,
      memo: document.getElementById('tf-memo').value.trim(),
    };
    if (!tx.date || !tx.content || !tx.amount) {
      alert('날짜, 내용, 금액은 필수입니다.');
      return;
    }
    if (id) {
      Store.updateTransaction(id, tx);
      editingId = null;
    } else {
      Store.addTransaction(tx);
    }
    render(root);
  }

  // ---------- render: stats ----------

  function renderStats() {
    const wrap = document.getElementById('budget-stats');
    if (!wrap) return;
    const list = monthTransactions(currentYm);
    const summary = computeSummary(list);
    wrap.innerHTML = `
      ${summaryCardsTemplate(summary)}
      <div class="stats-grid">
        <div class="card">
          <h3>대분류별 지출</h3>
          ${categoryBreakdownTemplate(list)}
        </div>
        <div class="card">
          <h3>결제수단별 합계</h3>
          ${simpleBarListTemplate(paymentBreakdown(list))}
        </div>
        <div class="card">
          <h3>태그별 합계</h3>
          ${simpleBarListTemplate(tagBreakdown(list))}
        </div>
        <div class="card">
          <h3>무지출 Day <span class="muted">(고정지출 제외)</span></h3>
          ${noSpendCalendarTemplate(currentYm, list)}
        </div>
        <div class="card">
          <h3>주차별 지출 추이</h3>
          ${weeklyTrendTemplate(list)}
        </div>
        <div class="card">
          <div class="card-header"><h3>예산 목표</h3><button id="copy-prev-budget" class="btn btn-sm">지난달 예산 불러오기</button></div>
          ${budgetGoalsTemplate(currentYm, list)}
        </div>
      </div>
    `;
    bindStatsEvents(wrap);
  }

  function summaryCardsTemplate(s) {
    return `
      <section class="summary-grid">
        <div class="summary-card income"><div class="summary-label">총 수입</div><div class="summary-value">${Util.formatWon(s.income)}</div></div>
        <div class="summary-card expense"><div class="summary-label">총 지출</div><div class="summary-value">${Util.formatWon(s.expense)}</div></div>
        <div class="summary-card saving"><div class="summary-label">총 저축</div><div class="summary-value">${Util.formatWon(s.saving)}</div></div>
        <div class="summary-card ${s.balance < 0 ? 'expense' : 'rate'}"><div class="summary-label">순잔액</div><div class="summary-value">${Util.formatWon(s.balance)}</div></div>
        <div class="summary-card rate"><div class="summary-label">저축률</div><div class="summary-value">${s.savingRate.toFixed(1)}%</div></div>
      </section>
    `;
  }

  function categoryBreakdownTemplate(list) {
    const data = categoryBreakdown(list);
    if (!data.length) return `<p class="muted">이번 달 지출 내역이 없습니다.</p>`;
    const max = Math.max(...data.map((d) => d.total));
    return `<div class="cat-list">${data
      .map((d) => {
        const expanded = expandedMajors.has(d.name);
        const subsEntries = Object.entries(d.subs).sort((a, b) => b[1] - a[1]);
        return `
          <div class="cat-row">
            <div class="cat-row-main" data-action="toggle-cat" data-major="${d.name}">
              <span class="cat-name">${expanded ? '▾' : '▸'} ${d.name}</span>
              <span class="cat-amount">${Util.formatWon(d.total)}</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${max ? (d.total / max) * 100 : 0}%"></div></div>
            <div class="cat-subs" ${expanded ? '' : 'hidden'}>
              ${subsEntries.map(([s, amt]) => `<div class="cat-sub-row"><span>${s}</span><span>${Util.formatWon(amt)}</span></div>`).join('')}
            </div>
          </div>`;
      })
      .join('')}</div>`;
  }

  function simpleBarListTemplate(map) {
    const entries = Object.entries(map).filter(([, v]) => v > 0);
    if (!entries.length) return `<p class="muted">데이터가 없습니다.</p>`;
    entries.sort((a, b) => b[1] - a[1]);
    const max = Math.max(...entries.map(([, v]) => v));
    return `<div class="bar-list">${entries
      .map(
        ([k, v]) => `
      <div class="bar-row">
        <span class="bar-label">${k}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${max ? (v / max) * 100 : 0}%"></div></div>
        <span class="bar-value">${Util.formatWon(v)}</span>
      </div>`
      )
      .join('')}</div>`;
  }

  function noSpendCalendarTemplate(ym, list) {
    const days = Util.daysInMonth(ym);
    const spendByDay = {};
    list.forEach((t) => {
      if (Categories.groupOf(t.major) !== 'variable') return;
      const day = Number(t.date.slice(8, 10));
      spendByDay[day] = (spendByDay[day] || 0) + (Number(t.amount) || 0);
    });
    const [y, m] = ym.split('-').map(Number);
    const firstWeekday = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Mon=0
    const isCurrentMonth = ym === Util.todayYm();
    const todayNum = Number(Util.todayDate().slice(8, 10));
    let cells = '';
    for (let i = 0; i < firstWeekday; i++) cells += `<div class="cal-cell empty"></div>`;
    let noSpendCount = 0;
    for (let d = 1; d <= days; d++) {
      let cls = 'cal-cell';
      const isFuture = isCurrentMonth && d > todayNum;
      if (isFuture) {
        cls += ' future';
      } else if (!spendByDay[d]) {
        cls += ' nospend';
        noSpendCount++;
      } else {
        cls += ' spend';
      }
      if (isCurrentMonth && d === todayNum) cls += ' today';
      const title = isFuture ? `${d}일` : `${d}일 ${spendByDay[d] ? Util.formatWon(spendByDay[d]) : '무지출'}`;
      cells += `<div class="${cls}" title="${title}">${d}</div>`;
    }
    return `
      <div class="cal-weekdays">${['월', '화', '수', '목', '금', '토', '일'].map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <p class="muted cal-summary">무지출 Day: ${noSpendCount}일</p>
    `;
  }

  function weeklyTrendTemplate(list) {
    const buckets = {};
    list.forEach((t) => {
      if (!Categories.isExpense(t.major)) return;
      const d = new Date(t.date);
      const day = d.getDate();
      const firstWeekday = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7;
      const week = Math.floor((day - 1 + firstWeekday) / 7) + 1;
      buckets[week] = (buckets[week] || 0) + (Number(t.amount) || 0);
    });
    const weeks = Object.keys(buckets)
      .map(Number)
      .sort((a, b) => a - b);
    if (!weeks.length) return `<p class="muted">데이터가 없습니다.</p>`;
    const max = Math.max(...weeks.map((w) => buckets[w]));
    return `<div class="bar-list">${weeks
      .map(
        (w) => `
      <div class="bar-row">
        <span class="bar-label">${w}주차</span>
        <div class="bar-track"><div class="bar-fill" style="width:${max ? (buckets[w] / max) * 100 : 0}%"></div></div>
        <span class="bar-value">${Util.formatWon(buckets[w])}</span>
      </div>`
      )
      .join('')}</div>`;
  }

  function budgetGoalsTemplate(ym, list) {
    const budgets = Store.getBudgets(ym);
    const actualByMajor = {};
    list.forEach((t) => {
      actualByMajor[t.major] = (actualByMajor[t.major] || 0) + (Number(t.amount) || 0);
    });
    return `<div class="goal-list">${Categories.LIST.map((c) => {
      const actual = actualByMajor[c.name] || 0;
      const target = budgets[c.name] || 0;
      const isExpenseGroup = c.group === 'fixed' || c.group === 'variable';
      const pct = target > 0 ? (actual / target) * 100 : 0;
      const over = isExpenseGroup && target > 0 && actual > target;
      return `
        <div class="goal-row">
          <span class="goal-name">${c.name}</span>
          <div class="bar-track"><div class="bar-fill ${over ? 'over' : ''}" style="width:${Math.min(pct, 100)}%"></div></div>
          <span class="goal-actual">${Util.formatWon(actual)}</span>
          <input type="number" min="0" class="goal-input" data-major="${c.name}" placeholder="목표" value="${target || ''}">
          <span class="goal-pct ${over ? 'over' : ''}">${target > 0 ? Math.round(pct) + '%' : '-'}</span>
        </div>`;
    }).join('')}</div>`;
  }

  function bindStatsEvents(wrap) {
    wrap.querySelectorAll('[data-action="toggle-cat"]').forEach((el) => {
      el.addEventListener('click', () => {
        const major = el.getAttribute('data-major');
        if (expandedMajors.has(major)) expandedMajors.delete(major);
        else expandedMajors.add(major);
        renderStats();
      });
    });
    wrap.querySelectorAll('.goal-input').forEach((el) => {
      el.addEventListener('change', () => {
        Store.setBudget(currentYm, el.getAttribute('data-major'), el.value);
        renderStats();
      });
    });
    const copyBtn = wrap.querySelector('#copy-prev-budget');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const ok = Store.copyBudgetFromPrevMonth(currentYm);
        alert(ok ? '지난달 예산을 불러왔습니다.' : '지난달에 저장된 예산이 없습니다.');
        if (ok) renderStats();
      });
    }
  }

  // ---------- render: table ----------

  function renderTable() {
    const wrap = document.getElementById('budget-table-wrap');
    if (!wrap) return;
    Util.preserveFocus(wrap, () => {
      wrap.innerHTML = tableTemplate();
    });
    bindTableEvents(wrap);
  }

  function tableTemplate() {
    const list = filteredSortedList();
    const majors = Categories.LIST.map((c) => c.name);
    return `
      <div class="table-filters">
        <input type="text" id="flt-search" placeholder="내용/메모 검색" value="${Util.escapeHtml(filters.text)}">
        <select id="flt-major">
          <option value="">전체 분류</option>
          ${majors.map((m) => `<option value="${m}" ${filters.major === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <select id="flt-payment">
          <option value="">전체 결제수단</option>
          ${Categories.PAYMENT_METHODS.map((p) => `<option value="${p}" ${filters.payment === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
        <select id="sort-key">
          <option value="date" ${sort.key === 'date' ? 'selected' : ''}>날짜순</option>
          <option value="amount" ${sort.key === 'amount' ? 'selected' : ''}>금액순</option>
        </select>
        <button id="sort-dir" class="btn btn-sm">${sort.dir === 'asc' ? '오름차순 ▲' : '내림차순 ▼'}</button>
      </div>
      ${
        list.length
          ? `<table class="tx-table">
        <thead><tr><th>날짜</th><th>내용</th><th>금액</th><th>분류</th><th>결제</th><th>태그</th><th></th></tr></thead>
        <tbody>
          ${list
            .map(
              (t) => `
            <tr>
              <td>${t.date}</td>
              <td>${Util.escapeHtml(t.content)}${t.memo ? `<div class="muted small">${Util.escapeHtml(t.memo)}</div>` : ''}</td>
              <td class="num ${amountClass(t.major)}">${Util.formatWon(t.amount)}</td>
              <td>${t.major}${t.sub ? ' · ' + t.sub : ''}</td>
              <td>${t.payment || '-'}</td>
              <td>${t.tag || '-'}</td>
              <td class="row-actions">
                <button class="icon-btn" data-action="edit" data-id="${t.id}">수정</button>
                <button class="icon-btn danger" data-action="delete" data-id="${t.id}">삭제</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
          : `<p class="muted">조건에 맞는 거래가 없습니다.</p>`
      }
      <p class="muted table-count">${list.length}건</p>
    `;
  }

  function bindTableEvents(wrap) {
    wrap.querySelector('#flt-search').addEventListener('input', (e) => {
      filters.text = e.target.value;
      renderTable();
    });
    wrap.querySelector('#flt-major').addEventListener('change', (e) => {
      filters.major = e.target.value;
      renderTable();
    });
    wrap.querySelector('#flt-payment').addEventListener('change', (e) => {
      filters.payment = e.target.value;
      renderTable();
    });
    wrap.querySelector('#sort-key').addEventListener('change', (e) => {
      sort.key = e.target.value;
      renderTable();
    });
    wrap.querySelector('#sort-dir').addEventListener('click', () => {
      sort.dir = sort.dir === 'asc' ? 'desc' : 'asc';
      renderTable();
    });
    wrap.querySelectorAll('[data-action="edit"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingId = btn.getAttribute('data-id');
        render(root);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    wrap.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('이 거래를 삭제할까요?')) {
          Store.deleteTransaction(btn.getAttribute('data-id'));
          refreshAll();
        }
      });
    });
  }

  // ---------- import / export ----------

  function csvEscape(v) {
    const s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCsv() {
    const rows = [['날짜', '내용', '금액', '대분류', '소분류', '지출방법', '태그', '메모']];
    Store.getState()
      .transactions.slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((t) => {
        rows.push([t.date, t.content, t.amount, t.major, t.sub, t.payment, t.tag || '', t.memo || '']);
      });
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    Util.downloadBlob('﻿' + csv, `budget-${Util.todayDate()}.csv`, 'text/csv;charset=utf-8');
  }

  function exportJson() {
    const data = JSON.stringify(Store.getState(), null, 2);
    Util.downloadBlob(data, `dashboard-backup-${Util.todayDate()}.json`, 'application/json');
  }

  function importJsonFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (confirm('기존 데이터를 모두 덮어씁니다. 계속할까요?')) {
          Store.replaceState(parsed);
          render(root);
        }
      } catch (e) {
        alert('올바른 JSON 백업 파일이 아닙니다.');
      }
    };
    reader.readAsText(file);
  }

  function importPastedRows(text, ym) {
    const y = Number(ym.split('-')[0]);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    let added = 0;
    let unknownCategory = 0;
    lines.forEach((line) => {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      const dateRaw = (cols[0] || '').trim();
      const content = (cols[1] || '').trim();
      const amountRaw = (cols[2] || '').trim();
      const major = (cols[3] || '').trim();
      const sub = (cols[4] || '').trim();
      const payment = (cols[5] || '').trim();
      const tag = (cols[6] || '').trim();
      if (!dateRaw || !content || !amountRaw) return;

      let date = null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
        date = dateRaw;
      } else {
        const m = dateRaw.match(/^(\d{1,2})[/.](\d{1,2})$/);
        if (m) date = `${y}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
      }
      if (!date) return;

      const amount = Number(amountRaw.replace(/[^0-9.-]/g, ''));
      if (!amount) return;

      let finalMajor = major;
      if (!major || !Categories.byName(major)) {
        unknownCategory++;
        finalMajor = major || '기타';
      }
      Store.addTransaction({
        date,
        content,
        amount,
        major: finalMajor,
        sub: sub || '',
        payment: payment || '',
        tag: tag || '',
      });
      added++;
    });
    return { added, unknownCategory };
  }

  return { render, computeSummary };
})();
