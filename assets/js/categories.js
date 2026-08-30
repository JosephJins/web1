const Categories = (function () {
  const LIST = [
    { name: '수입', group: 'income', subs: ['기본급여', '성과급여', '금융소득', '사업소득', '기타소득', '부동산소득'] },
    { name: '저축', group: 'saving', subs: ['주택청약', '적금', '퇴직연금', '예금', '주식', '코인', '대출상환'] },
    { name: '고정지출', group: 'fixed', subs: ['관리비', '보험료', '통신비', '헌금', '대출원리금', '정기구독', '아파트_보증금', '아파트_월세'] },
    { name: '식비', group: 'variable', subs: ['장보기', '군것질', '외식', '배달', '점심값'] },
    { name: '카페', group: 'variable', subs: ['커피/음료', '베이커리'] },
    { name: '생활용품', group: 'variable', subs: ['생활용품', '가구/가전'] },
    { name: '교통비', group: 'variable', subs: ['주유비', '주차/통행료', 'KTX/대중교통', '택시비', '차량유지비'] },
    { name: '의복/미용', group: 'variable', subs: ['의류', '헤어', '뷰티/잡화'] },
    { name: '육아비', group: 'variable', subs: ['의류', '기저귀', '소모품', '프로그램'] },
    { name: '건강', group: 'variable', subs: ['병원/약국', '영양제', '운동비'] },
    { name: '자기계발', group: 'variable', subs: ['도서', '강의/응시료', '문화생활'] },
    { name: '여행', group: 'variable', subs: ['숙박비', '교통비', '식비', '기타'] },
    { name: '경조사', group: 'variable', subs: ['가족', '결혼', '장례', '생일', '기타'] },
    { name: '기타', group: 'variable', subs: ['기타'] },
  ];

  const PAYMENT_METHODS = ['현금', '신용카드', '체크카드', '계좌이체'];
  const TAGS = ['소비', '수익', '페이백', '투자', '반성'];

  const GROUP_LABELS = { income: '수입', saving: '저축', fixed: '고정지출', variable: '변동지출' };

  function byName(name) {
    return LIST.find((c) => c.name === name);
  }
  function subsOf(name) {
    const c = byName(name);
    return c ? c.subs : [];
  }
  function groupOf(name) {
    const c = byName(name);
    return c ? c.group : null;
  }
  function isExpense(name) {
    const g = groupOf(name);
    return g === 'fixed' || g === 'variable';
  }
  function groupLabel(g) {
    return GROUP_LABELS[g] || g;
  }

  return { LIST, PAYMENT_METHODS, TAGS, byName, subsOf, groupOf, isExpense, groupLabel };
})();
