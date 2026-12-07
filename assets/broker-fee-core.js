/*!
 * 부동산 중개수수료 계산 엔진 (v6.5.9)
 * 주택 매매·교환 / 임대차(전세·월세) 상한요율표 + 한도액 + 부가세
 *
 * 요율 기준: 2021-10-19 시행 「주택 중개보수 요율 개편」(국토교통부 고시·지자체 조례 반영 표준표)
 *   · 상한요율이므로 실제 수수료는 이보다 낮게 협의할 수 있다.
 *   · 임대차 거래금액 = 보증금 + (월세 × 100)
 */
(function (global) {
  'use strict';

  var SALE = {
    key: 'sale',
    label: '매매·교환',
    bands: [
      { max: 50000000, rate: 0.6, cap: 250000, label: '5천만원 미만' },
      { max: 200000000, rate: 0.5, cap: 800000, label: '5천만원 이상 ~ 2억원 미만' },
      { max: 900000000, rate: 0.4, cap: null, label: '2억원 이상 ~ 9억원 미만' },
      { max: 1200000000, rate: 0.5, cap: null, label: '9억원 이상 ~ 12억원 미만' },
      { max: 1500000000, rate: 0.6, cap: null, label: '12억원 이상 ~ 15억원 미만' },
      { max: Infinity, rate: 0.7, cap: null, label: '15억원 이상' }
    ]
  };

  var LEASE = {
    key: 'lease',
    label: '임대차(전세·월세)',
    bands: [
      { max: 50000000, rate: 0.5, cap: 200000, label: '5천만원 미만' },
      { max: 100000000, rate: 0.4, cap: 300000, label: '5천만원 이상 ~ 1억원 미만' },
      { max: 600000000, rate: 0.3, cap: null, label: '1억원 이상 ~ 6억원 미만' },
      { max: 1200000000, rate: 0.4, cap: null, label: '6억원 이상 ~ 12억원 미만' },
      { max: 1500000000, rate: 0.5, cap: null, label: '12억원 이상 ~ 15억원 미만' },
      { max: Infinity, rate: 0.6, cap: null, label: '15억원 이상' }
    ]
  };

  var VAT_RATE = 0.1;

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  function table(kind) {
    return kind === 'lease' ? LEASE : SALE;
  }

  function bandOf(kind, amount) {
    var t = table(kind);
    for (var i = 0; i < t.bands.length; i++) {
      if (amount < t.bands[i].max) return t.bands[i];
    }
    return t.bands[t.bands.length - 1];
  }

  /** 매매가(또는 보증금)·월세로 거래금액과 상한 수수료를 계산 */
  function calc(opts) {
    opts = opts || {};
    var kind = opts.kind === 'lease' ? 'lease' : 'sale';
    var price = Math.max(0, num(opts.price));          // 매매가 또는 보증금
    var monthlyRent = kind === 'lease' ? Math.max(0, num(opts.monthlyRent)) : 0;
    var withVat = !!opts.withVat;

    var amount = kind === 'lease' ? price + monthlyRent * 100 : price;
    var band = bandOf(kind, amount);
    var raw = amount * band.rate / 100;
    var capped = band.cap !== null && raw > band.cap;
    var fee = Math.round(capped ? band.cap : raw);
    var vat = withVat ? Math.round(fee * VAT_RATE) : 0;

    return {
      kind: kind,
      kindLabel: table(kind).label,
      price: price,
      monthlyRent: monthlyRent,
      amount: amount,
      bandLabel: band.label,
      ratePct: band.rate,
      rateAmount: Math.round(raw),
      cap: band.cap,
      capApplied: capped,
      fee: fee,
      withVat: withVat,
      vat: vat,
      total: fee + vat,
      // 요율을 0.1%p 낮춰 협의했을 때의 예시(하한은 0.1%)
      negotiatedFee: Math.round(amount * Math.max(band.rate - 0.1, 0.1) / 100)
    };
  }

  /** 같은 거래를 매매/임대차 표로 각각 볼 때 쓰는 도우미 */
  function tableFor(kind) {
    return table(kind).bands.map(function (b) {
      return { max: b.max === Infinity ? null : b.max, rate: b.rate, cap: b.cap, label: b.label };
    });
  }

  global.BrokerFeeCore = {
    SALE: SALE,
    LEASE: LEASE,
    VAT_RATE: VAT_RATE,
    num: num,
    calc: calc,
    bandOf: bandOf,
    tableFor: tableFor
  };
})(typeof window !== 'undefined' ? window : this);
