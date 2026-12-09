/*!
 * 자동차세 계산 엔진 (v6.6.0)
 * 비영업용 승용자동차 소유분 — 배기량 세율 · 차령 경감 · 지방교육세 · 1월 연납 공제
 *
 * 기준: 지방세법 제127조(과세표준과 세율) · 제128조(납기) · 제151조(지방교육세)
 *       지방세법 시행령 제122조(차령) · 제125조(연납 공제)
 *   · 승용차 cc당 세율: 1,000cc 이하 80원 / 1,600cc 이하 140원 / 1,600cc 초과 200원
 *   · 차령 경감: 3년차부터 매년 5%p, 12년 이상 50% (기분 세액 = 연세액/2 − (연세액/2 × 5%) × (차령−2))
 *   · 지방교육세 = 자동차세액의 30%
 *   · 그 밖의 승용차(전기·수소 등): 비영업용 연 100,000원, 차령 경감 없음
 *   · 연납 공제 = 연세액 × (2월 1일~12월 31일 334일 ÷ 365) × 5/100
 *   · 지방자치단체는 조례로 표준세율의 50%까지 더 높게 정할 수 있다(표준세율 기준 계산).
 */
(function (global) {
  'use strict';

  var EDU_RATE = 0.30;          // 지방교육세 = 자동차세액의 30%
  var AGE_STEP = 5;             // 차령 1년마다 5%p
  var AGE_MAX = 50;             // 12년 이상 50%
  var PREPAY_DAYS = 334;        // 2월 1일 ~ 12월 31일
  var PREPAY_YEAR_DAYS = 365;
  var PREPAY_RATE = 0.05;       // 연 5%
  var ECO_ANNUAL = 100000;      // 전기·수소 등 그 밖의 승용차(비영업용) 연세액
  var SMALL_ANNUAL = 100000;    // 연세액 10만원 이하 → 6월 일괄 부과 가능
  var LATE_RATE = 0.03;         // 납부지연가산세 3%

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  /** cc당 세율 — 비영업용 승용자동차 */
  function ratePerCc(cc) {
    if (cc <= 1000) return 80;
    if (cc <= 1600) return 140;
    return 200;
  }

  /** 차령 경감률(%) — 3년차 5%부터 12년 이상 50% */
  function discountPct(age) {
    if (!isFinite(age) || age <= 2) return 0;
    var pct = (Math.floor(age) - 2) * AGE_STEP;
    return Math.min(Math.max(pct, 0), AGE_MAX);
  }

  /**
   * @param {object} opts
   *   cc: 배기량(cc) · age: 차령(년) · fuel: 'gas'(내연기관) | 'eco'(전기·수소)
   */
  function calc(opts) {
    opts = opts || {};
    var fuel = opts.fuel === 'eco' ? 'eco' : 'gas';
    var cc = Math.max(0, Math.floor(num(opts.cc)));
    var age = Math.max(0, Math.floor(num(opts.age)));
    var pct = fuel === 'eco' ? 0 : discountPct(age);

    var rate = fuel === 'eco' ? 0 : ratePerCc(cc);
    var baseAnnual = fuel === 'eco' ? ECO_ANNUAL : Math.round(cc * rate);   // 감면 전 연세액
    var discountedAnnual = Math.round(baseAnnual * (1 - pct / 100));        // 감면 후 연세액
    var eduAnnual = Math.round(discountedAnnual * EDU_RATE);
    var annualTotal = discountedAnnual + eduAnnual;

    var halfTax = Math.round(discountedAnnual / 2);
    var halfEdu = Math.round(halfTax * EDU_RATE);
    var halfTotal = halfTax + halfEdu;

    // 1월 연납(1월 16일~31일 신고납부) — 남은 기간 334일분에 연 5% 공제
    var prepayDeduction = Math.round(discountedAnnual * (PREPAY_DAYS / PREPAY_YEAR_DAYS) * PREPAY_RATE);
    var prepayTax = discountedAnnual - prepayDeduction;
    var prepayEdu = Math.round(prepayTax * EDU_RATE);
    var prepayTotal = prepayTax + prepayEdu;

    return {
      fuel: fuel,
      fuelLabel: fuel === 'eco' ? '전기·수소 등' : '내연기관(휘발유·경유)',
      cc: cc,
      age: age,
      ratePerCc: rate,
      baseAnnual: baseAnnual,
      discountPct: pct,
      discountedAnnual: discountedAnnual,
      eduAnnual: eduAnnual,
      annualTotal: annualTotal,
      halfTax: halfTax,
      halfEdu: halfEdu,
      halfTotal: halfTotal,
      junTotal: halfTotal,
      decTotal: halfTotal,
      prepayDeduction: prepayDeduction,
      prepayTax: prepayTax,
      prepayEdu: prepayEdu,
      prepayTotal: prepayTotal,
      prepaySaving: annualTotal - prepayTotal,
      monthlyAverage: Math.round(annualTotal / 12),
      latePenalty: Math.round(halfTotal * LATE_RATE),
      smallAnnual: discountedAnnual <= SMALL_ANNUAL
    };
  }

  /** 배기량별 연세액 표(감면 전) — 문서·표 생성용 */
  function table(ccList) {
    return (ccList || [998, 1000, 1200, 1598, 1600, 1800, 1999, 2000, 2497, 3000, 3470]).map(function (cc) {
      var tax = Math.round(cc * ratePerCc(cc));
      var edu = Math.round(tax * EDU_RATE);
      return { cc: cc, rate: ratePerCc(cc), tax: tax, edu: edu, total: tax + edu, half: Math.round((tax + edu) / 2) };
    });
  }

  global.CarTaxCore = {
    EDU_RATE: EDU_RATE,
    ECO_ANNUAL: ECO_ANNUAL,
    PREPAY_DAYS: PREPAY_DAYS,
    num: num,
    ratePerCc: ratePerCc,
    discountPct: discountPct,
    calc: calc,
    table: table
  };
})(typeof window !== 'undefined' ? window : this);
