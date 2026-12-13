import { test } from "node:test";
import assert from "node:assert/strict";
import { to30h, parseSyoboiTime, seasonLabel } from "../src/time.ts";
import { buildSlots } from "../src/collect.ts";
import { serviceOf } from "../src/services.ts";
import type { Prog } from "../src/syoboi.ts";
import type { ServiceKey } from "../src/types.ts";

test("5時前は前日の24時台以降として扱う", () => {
  // 2027-01-07(木) 1:30 → 水曜 25:30
  assert.deepEqual(to30h(parseSyoboiTime("2027-01-07 01:30:00")), { day: 2, time: "25:30", date: "2027-01-06" });
  // 月初またぎ：2027-02-01(月) 0:00 → 日曜 24:00
  assert.deepEqual(to30h(parseSyoboiTime("2027-02-01 00:00:00")), { day: 6, time: "24:00", date: "2027-01-31" });
  // 5:00 ちょうどは当日
  assert.equal(to30h(parseSyoboiTime("2027-01-07 05:00:00")).day, 3);
});

test("チャンネル名から配信サービスを判定", () => {
  assert.equal(serviceOf("dアニメストア"), "danime");
  assert.equal(serviceOf("Abemaアニメ"), "abema");
  assert.equal(serviceOf("U-NEXT"), "unext");
  assert.equal(serviceOf("TOKYO MX"), undefined);
});

test("季節表記", () => {
  assert.equal(seasonLabel({ y: 2026, mo: 12, d: 14, h: 1, mi: 0 }), "2026秋");
  assert.equal(seasonLabel({ y: 2026, mo: 12, d: 20, h: 1, mi: 0 }), "2027冬");
});

test("枠の組み立て：同時刻はまとめ、再放送・削除は除外、各サービスは最初の回", () => {
  const p = (o: Partial<Prog>): Prog => ({ pid: 0, tid: 1, chId: 1, stTime: "", flag: 0, deleted: false, ...o });
  const ch = new Map<number, ServiceKey>([[1, "danime"], [2, "abema"], [3, "unext"]]);
  const titles = new Map([[1, "作品A"], [2, "作品B"]]);
  const slots = buildSlots([
    p({ tid: 1, chId: 1, stTime: "2027-01-06 22:30:00", flag: 2, count: 1 }),
    p({ tid: 1, chId: 2, stTime: "2027-01-06 22:30:00", flag: 2, count: 1 }),
    p({ tid: 1, chId: 1, stTime: "2027-01-13 22:30:00", count: 2 }), // 翌週分は無視
    p({ tid: 1, chId: 3, stTime: "2027-01-07 00:00:00", count: 1 }), // U-NEXTは別時刻 → 別枠
    p({ tid: 2, chId: 1, stTime: "2027-01-08 23:00:00", flag: 8 }), // 再放送
    p({ tid: 2, chId: 2, stTime: "2027-01-08 23:00:00", deleted: true }),
  ], ch, titles);

  assert.equal(slots.length, 2);
  assert.deepEqual(slots[0], {
    tid: 1, title: "作品A", day: 2, time: "22:30", services: ["danime", "abema"],
    isNew: true, startDate: "2027-01-06", count: 1,
  });
  assert.equal(slots[1].time, "24:00");
  assert.deepEqual(slots[1].services, ["unext"]);
});
