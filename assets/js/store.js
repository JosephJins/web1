const Store = (function () {
  const KEY = 'myDashboard.budget.v1';

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { transactions: [], budgets: {} };
      const parsed = JSON.parse(raw);
      return { transactions: parsed.transactions || [], budgets: parsed.budgets || {} };
    } catch (e) {
      console.error('저장된 데이터를 불러오지 못했습니다.', e);
      return { transactions: [], budgets: {} };
    }
  }

  let state = load();

  function persist() {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function getState() {
    return state;
  }

  function replaceState(next) {
    state = { transactions: next.transactions || [], budgets: next.budgets || {} };
    persist();
  }

  function addTransaction(tx) {
    const record = Object.assign(
      { id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) },
      tx
    );
    state.transactions.push(record);
    persist();
    return record;
  }

  function updateTransaction(id, patch) {
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) return;
    state.transactions[idx] = Object.assign({}, state.transactions[idx], patch);
    persist();
  }

  function deleteTransaction(id) {
    state.transactions = state.transactions.filter((t) => t.id !== id);
    persist();
  }

  function getBudgets(ym) {
    return state.budgets[ym] || {};
  }

  function setBudget(ym, category, amount) {
    if (!state.budgets[ym]) state.budgets[ym] = {};
    if (amount === null || amount === '' || Number(amount) === 0) {
      delete state.budgets[ym][category];
    } else {
      state.budgets[ym][category] = Number(amount);
    }
    persist();
  }

  function copyBudgetFromPrevMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevYm = prevDate.getFullYear() + '-' + String(prevDate.getMonth() + 1).padStart(2, '0');
    const prev = state.budgets[prevYm];
    if (!prev) return false;
    state.budgets[ym] = Object.assign({}, prev);
    persist();
    return true;
  }

  return {
    getState,
    replaceState,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getBudgets,
    setBudget,
    copyBudgetFromPrevMonth,
  };
})();
