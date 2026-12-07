/*!
 * 전월세 전환율 계산 엔진 (v6.5.9)
 * 보증금을 월세로, 월세를 보증금으로 바꾸는 두 방향 계산 + 법정 상한 대조
 *
 * 계산식
 *   환산 대상 보증금 = 전세보증금 − 월세보증금
 *   월세 = 환산 대상 보증금 × 전환율 ÷ 12
 *   실효 전환율 = 월세 × 12 ÷ 환산 대상 보증금 × 100
 *   법정 상한 = min(한국은행 기준금리 + 2%p, 10%)   — 주택임대차보호법 제7조의2·시행령 제9조
 */
(function (global) {
  'use strict';

  // 2026-11-26 한국은행 기준금리 3.25% (전 사이트 공통 기준값)
  var BASE_RATE = 3.25;
  var SPREAD = 2;
  var HARD_CAP = 10;

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  function capRate() {
    return Math.min(BASE_RATE + SPREAD, HARD_CAP);
  }

  /** 보증금 → 월세 (전세를 반전세로) */
  function convert(opts) {
    opts = opts || {};
    var jeonse = Math.max(0, num(opts.jeonseDeposit));
    var monthly = Math.max(0, num(opts.monthlyDeposit));
    var rate = Math.max(0, num(opts.ratePct));
    var gap = jeonse - monthly;
    var valid = gap > 0 && rate > 0;
    var monthlyRent = valid ? Math.round(gap * rate / 100 / 12) : 0;
    var annualInterest = valid ? Math.round(gap * rate / 100) : 0;
    var effectiveRate = valid ? monthlyRent * 12 / gap * 100 : null;
    var cap = capRate();
    // 법정 상한 금액은 상한을 넘지 않도록 내림
    var capMonthlyRent = gap > 0 ? Math.floor(gap * cap / 100 / 12) : 0;
    return {
      jeonseDeposit: jeonse,
      monthlyDeposit: monthly,
      gap: Math.max(0, gap),
      ratePct: rate,
      valid: valid,
      reason: gap <= 0 ? 'gap' : (rate <= 0 ? 'rate' : ''),
      monthlyRent: monthlyRent,
      annualInterest: annualInterest,
      effectiveRatePct: effectiveRate,
      capRatePct: cap,
      capMonthlyRent: capMonthlyRent,
      overCap: valid && rate > cap + 1e-9,
      headroom: Math.max(0, capMonthlyRent - monthlyRent),
      perTenMillion: Math.round(10000000 * rate / 100 / 12),
      monthlyPerThousand: Math.round(1000 * rate / 100 / 12)
    };
  }

  /** 월세 → 보증금 (월세를 낮추려면 보증금을 얼마나 올려야 하는지) */
  function reverse(opts) {
    opts = opts || {};
    var jeonse = Math.max(0, num(opts.jeonseDeposit));
    var currentDeposit = Math.max(0, num(opts.monthlyDeposit));
    var targetRent = Math.max(0, num(opts.targetMonthlyRent));
    var rate = Math.max(0, num(opts.ratePct));
    var valid = rate > 0 && jeonse > 0;
    var gapNeeded = valid ? targetRent * 12 / (rate / 100) : 0;
    var requiredDeposit = Math.ceil(jeonse - gapNeeded);
    var extra = requiredDeposit - currentDeposit;
    return {
      valid: valid,
      reason: rate <= 0 ? 'rate' : (jeonse <= 0 ? 'jeonse' : ''),
      gapNeeded: Math.round(gapNeeded),
      requiredDeposit: requiredDeposit,
      extraDeposit: extra,
      feasible: requiredDeposit >= 0 && requiredDeposit <= jeonse,
      targetMonthlyRent: targetRent,
      ratePct: rate
    };
  }

  global.JeonseConversionCore = {
    BASE_RATE: BASE_RATE,
    SPREAD: SPREAD,
    HARD_CAP: HARD_CAP,
    capRate: capRate,
    convert: convert,
    reverse: reverse,
    num: num
  };
})(typeof window !== 'undefined' ? window : this);
