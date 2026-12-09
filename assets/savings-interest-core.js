/*!
 * 예·적금 이자 계산 엔진 (v6.6.0)
 * 정기예금(거치식) · 정기적금(정액적립식) — 단리/월복리, 이자소득세 15.4%, 비과세
 *
 * 기준: 소득세법 제129조(원천징수세율 14%) · 지방세법 제103조의13(개인지방소득세 = 소득세의 10%)
 *       소득세법 제14조 제3항 제6호(이자·배당 2,000만원 이하 분리과세)
 *       예금자보호법 시행령 제18조 제7항(2025-09-01부터 1억원)
 *   · 세금은 소득세 10원 미만, 지방소득세 10원 미만 절사(국고금 관리법 제47조)
 *   · 적금 단리 이자 = 월 납입액 × 연이율 ÷ 12 × n(n+1) ÷ 2
 *   · 적금 월복리 이자 = 월 납입액 × [{(1+r/12)^(n+1) − (1+r/12)} ÷ (r/12) − n]
 */
(function (global) {
  'use strict';

  var INCOME_TAX = 0.14;        // 소득세
  var LOCAL_TAX = 0.10;         // 개인지방소득세 = 소득세의 10% → 합계 15.4%
  var PROTECT_LIMIT = 100000000; // 예금자보호 한도(원금+이자, 2025-09-01부터)
  var FINANCIAL_THRESHOLD = 20000000; // 금융소득 종합과세 기준(이자+배당)

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  function floor10(x) {
    return Math.floor(x / 10) * 10;
  }

  /** 세전 이자 → 세금·세후 이자 */
  function tax(interest, taxable) {
    var it = Math.floor(interest);
    var incomeTax = taxable ? floor10(it * INCOME_TAX) : 0;
    var localTax = taxable ? floor10(incomeTax * LOCAL_TAX) : 0;
    return {
      grossInterest: it,
      incomeTax: incomeTax,
      localTax: localTax,
      taxTotal: incomeTax + localTax,
      netInterest: it - incomeTax - localTax
    };
  }

  /** 정기예금(거치식) */
  function calcDeposit(opts) {
    opts = opts || {};
    var principal = Math.max(0, Math.floor(num(opts.principal)));
    var ratePct = Math.max(0, num(opts.ratePct));
    var months = Math.max(1, Math.floor(num(opts.months) || 12));
    var compound = !!opts.compound;
    var taxable = opts.taxable !== false;

    var r = ratePct / 100;
    var interest = compound
      ? principal * (Math.pow(1 + r / 12, months) - 1)
      : principal * r * months / 12;

    var t = tax(interest, taxable);
    var maturity = principal + t.netInterest;
    var years = months / 12;

    return {
      kind: 'deposit',
      principal: principal,
      paid: principal,
      ratePct: ratePct,
      months: months,
      compound: compound,
      taxable: taxable,
      grossInterest: t.grossInterest,
      incomeTax: t.incomeTax,
      localTax: t.localTax,
      taxTotal: t.taxTotal,
      netInterest: t.netInterest,
      maturity: maturity,
      // 세후 연환산 수익률(%)
      effectiveRate: principal > 0 ? (t.netInterest / principal) / years * 100 : 0,
      monthlyNetInterest: Math.round(t.netInterest / months),
      protectionHeadroom: PROTECT_LIMIT - maturity,
      // 이자 2,000만원에 닿는 원금 규모(같은 금리·기간 기준)
      thresholdPrincipal: r > 0 ? Math.round(FINANCIAL_THRESHOLD / (r * years)) : 0
    };
  }

  /** 정기적금(정액적립식, 매월 같은 날 같은 금액) */
  function calcInstallment(opts) {
    opts = opts || {};
    var monthly = Math.max(0, Math.floor(num(opts.monthly)));
    var ratePct = Math.max(0, num(opts.ratePct));
    var months = Math.max(1, Math.floor(num(opts.months) || 12));
    var compound = !!opts.compound;
    var taxable = opts.taxable !== false;

    var r = ratePct / 100;
    var q = 1 + r / 12;
    var interest;
    if (compound) {
      interest = r > 0
        ? monthly * ((Math.pow(q, months + 1) - q) / (r / 12) - months)
        : 0;
    } else {
      interest = monthly * r / 12 * (months * (months + 1) / 2);
    }

    var t = tax(interest, taxable);
    var paid = monthly * months;
    var maturity = paid + t.netInterest;
    var years = months / 12;

    return {
      kind: 'installment',
      monthly: monthly,
      paid: paid,
      ratePct: ratePct,
      months: months,
      compound: compound,
      taxable: taxable,
      grossInterest: t.grossInterest,
      incomeTax: t.incomeTax,
      localTax: t.localTax,
      taxTotal: t.taxTotal,
      netInterest: t.netInterest,
      maturity: maturity,
      effectiveRate: paid > 0 ? (t.netInterest / paid) / years * 100 : 0,
      // 표시금리가 실제로 붙는 비율(적금 단리 기준 (n+1)/2n)
      appliedRate: ratePct * (months + 1) / (2 * months),
      monthlyNetInterest: Math.round(t.netInterest / months),
      protectionHeadroom: PROTECT_LIMIT - maturity,
      thresholdPrincipal: r > 0 ? Math.round(FINANCIAL_THRESHOLD / (r * years)) : 0
    };
  }

  global.SavingsCore = {
    INCOME_TAX: INCOME_TAX,
    LOCAL_TAX: LOCAL_TAX,
    PROTECT_LIMIT: PROTECT_LIMIT,
    FINANCIAL_THRESHOLD: FINANCIAL_THRESHOLD,
    num: num,
    tax: tax,
    calcDeposit: calcDeposit,
    calcInstallment: calcInstallment
  };
})(typeof window !== 'undefined' ? window : this);
