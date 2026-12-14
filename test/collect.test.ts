import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize30h, weekly30h, seasonLabel } from "../src/time.ts";
import { mergeSlots, titleKey } from "../src/collect.ts";
import { parseAnimatetimes } from "../src/sources/animatetimes.ts";
import { parseMainTxt } from "../src/sources/danime.ts";
import type { Slot } from "../src/types.ts";

test("30時制への正規化", () => {
  // 2027-01-07(木) 1:30 → 水曜 25:30
  assert.deepEqual(normalize30h({ y: 2027, mo: 1, d: 7 }, 1, 30), { date: { y: 2027, mo: 1, d: 6 }, day: 2, time: "25:30" });
  // すでに30時制（1/11 26:00）はそのまま
  assert.equal(normalize30h({ y: 2027, mo: 1, d: 11 }, 26, 0).time, "26:00");
  // 月初またぎ：2/1(月) 0:00 → 1/31(日) 24:00
  assert.deepEqual(normalize30h({ y: 2027, mo: 2, d: 1 }, 0, 0).date, { y: 2027, mo: 1, d: 31 });
});

test("曜日＋時刻だけの枠（dアニメの workWeek/workTime）", () => {
  assert.deepEqual(weekly30h(5, 0, 0), { day: 4, time: "24:00" });   // 土 0:00 → 金 24:00
  assert.deepEqual(weekly30h(0, 0, 30), { day: 6, time: "24:30" });  // 月 0:30 → 日 24:30
  assert.deepEqual(weekly30h(1, 21, 55), { day: 1, time: "21:55" });
});

test("季節表記", () => {
  assert.equal(seasonLabel({ y: 2026, mo: 12, d: 14 }), "2026秋");
  assert.equal(seasonLabel({ y: 2026, mo: 12, d: 20 }), "2027冬");
});

test("作品名の表記ゆれ", () => {
  assert.equal(titleKey("メラ×デス　死神と僕の異常な恋"), titleKey("メラ×デス 死神と僕の異常な恋"));
  assert.equal(titleKey("ＢａｎＧ Ｄｒｅａｍ！"), titleKey("BanG Dream!"));
  assert.equal(titleKey("TVアニメ『スピリットサークル』"), titleKey("スピリットサークル"));
  assert.equal(titleKey("同居している剣聖【オンエア版】"), titleKey("同居している剣聖"));
});

// アニメイトタイムズ記事をテキスト化した行（実際の構造を模したもの）
const LINES = [
  "2026年12月23日（水）",
  "ツイステッドワンダーランド",
  "【最速放送】",
  "17:00～　Disney+",
  "関連記事",
  "2026年12月27日（日）",
  "スピリットサークル",
  "【最速放送】",
  "18:00～　TOKYO MXほか",
  "【配信サービス】",
  "Netflix、Prime Video",
  "※第1話～第7話一挙放送",
  "関連記事",
  "2027年01月06日（水）",
  "異世界転生騒動記",
  "【最速放送】",
  "22:00～　TOKYO MX",
  "【配信サービス】",
  "dアニメストア、ABEMA、U-NEXT",
  "※2027年1月6日（水）22:30～dアニメストア、ABEMA、U-NEXTにて地上波1週間先行・見放題独占配信",
  "関連記事",
  "2027年01月08日（金）",
  "ヒストリエ",
  "【最速放送】",
  "25:23～　MBS/TBS",
  "【配信サービス】",
  "Prime Video",
  "関連記事",
];

test("アニメイトタイムズの解析：対象3サービスだけ拾う", () => {
  const slots = parseAnimatetimes(LINES, "src");
  assert.equal(slots.length, 3); // 異世界転生騒動記は対象外（dアニメは公式から取る）

  // 最速放送が配信サービス自身 → 正確な時刻・最速
  assert.deepEqual(slots[0], { title: "ツイステッドワンダーランド", day: 2, time: "17:00", services: ["disney"], approx: false, kind: "最速", startDate: "2026-12-23", source: "src" });
  // TV放送が最速 → 放送時刻で代用（approx）
  assert.deepEqual(slots[1].services, ["netflix", "prime"]);
  assert.equal(slots[1].approx, true);
  assert.equal(slots[1].day, 6);
  // 25:23 は金曜の欄
  assert.equal(slots[2].day, 4);
  assert.equal(slots[2].time, "25:23");
});

test("注記の先行配信日時を優先", () => {
  const slots = parseAnimatetimes([
    "2027年01月06日（水）", "魔術を極めて旅に出た転生エルフ", "【最速放送】", "24:00～　TOKYO MX",
    "【配信サービス】", "Netflix、Prime Video",
    "※2026年12月30日（水）24:00～Netflixにて地上波1週間先行配信", "関連記事",
  ], "src");
  const nf = slots.find((s) => s.services.includes("netflix"))!;
  assert.equal(nf.startDate, "2026-12-30");
  assert.equal(nf.kind, "先行");
  assert.equal(nf.approx, false);
  const pv = slots.find((s) => s.services.includes("prime"))!;
  assert.equal(pv.startDate, "2027-01-06");
  assert.equal(pv.approx, true);
});

test("枠のマージ：同作品・同時刻はサービスをまとめ、正確な時刻を優先", () => {
  const a: Slot = { title: "作品A", day: 2, time: "22:30", services: ["danime"], source: "x" };
  const b: Slot = { title: "作品Ａ", day: 2, time: "22:30", services: ["netflix"], approx: true, kind: "先行", source: "y" };
  const c: Slot = { title: "作品B", day: 0, time: "21:00", services: ["prime"], source: "y" };
  const m = mergeSlots([a, b, c]);
  assert.equal(m.length, 2);
  assert.equal(m[0].title, "作品B");
  assert.deepEqual(m[1].services, ["danime", "netflix"]);
  assert.equal(m[1].approx, false);
  assert.equal(m[1].kind, "先行");
});

test("放送時刻の枠は、同じ曜日の正確な枠へ寄せる", () => {
  const m = mergeSlots([
    { title: "メラ×デス 死神と僕の異常な恋", day: 1, time: "22:00", services: ["prime"], approx: true, source: "y" },
    { title: "メラ×デス　死神と僕の異常な恋", day: 1, time: "22:30", services: ["danime"], source: "x" },
  ]);
  assert.equal(m.length, 1);
  assert.equal(m[0].time, "22:30");
  assert.deepEqual(m[0].services, ["danime", "prime"]);
});

test("dアニメの初回日時：2種類の表記", () => {
  assert.deepEqual(parseMainTxt("2027/01/04&nbsp;22:00"), { y: 2027, mo: 1, d: 4, h: 22, mi: 0 });
  assert.deepEqual(parseMainTxt("2026年10月5日(月)24:00～"), { y: 2026, mo: 10, d: 5, h: 24, mi: 0 });
  assert.equal(parseMainTxt("近日配信"), undefined);
});
