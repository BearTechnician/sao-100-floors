/**
 * 第 55 層 — 室內擴建（fix29，Jimmy 2026-12-29 重點：全建築內部大幅擴大到
 * 有意義空間、擺設不重疊、動線寬敞、配合透視視野）
 * 職責：在既有建築外殼內加隔間房間與家具互動——血盟總部（接待/檔案/
 *       迴廊閱覽/西翼檔案室/東翼醫務室+置物櫃）、鐵匠鋪（煤倉/辦公室/
 *       工作台/展示櫃）、軍需倉庫辦公室、兵營軍械間、浴場更衣區、
 *       公寓臥室隔間。民房二樓隔間在 town.js house()、閣樓擴大同處。
 * 原則：不動任務/商店/鍛造互動座標；隔牆留寬門洞（≥1.1m）、家具間距
 *       ≥0.9m 動線；全部 merged buckets + addFurniture 登記互動。
 * 依賴：box, solid, addFurniture, flushBuckets
 */
let kernel;

function B(mat, x, y, z, w, h, d, o) { kernel.box(mat, x, y, z, w, h, d, o || {}); }
function S(x, z, w, d, y0, y1) { kernel.solid(x, z, w, d, y0 || 0, y1 || 1.2); }
function F(kind, x, y, z, yaw, name, desc, opts) {
  if (kernel.addFurniture)
    kernel.addFurniture(kind, x, y, z, yaw || 0, name, Object.assign({ desc }, opts || {}));
}
/* 隔牆：沿 z 或 x，segments 為 [中心, 長度]，高 h、底 y0，含門洞楣 */
function wallZ(x, y0, h, segs, mat) {
  segs.forEach(([cz, len]) => { B(mat || "plaster", x, y0 + h / 2, cz, 0.16, h, len); S(x, cz, 0.26, len, y0, y0 + h); });
  B("darkWood", x, y0 + h + 0.07, segs[0][0], 0.24, 0.14, segs[0][1]);
}
function wallX(z, y0, h, segs, mat) {
  segs.forEach(([cx, len]) => { B(mat || "plaster", cx, y0 + h / 2, z, len, h, 0.16); S(cx, z, len, 0.26, y0, y0 + h); });
}
function desk(x, y, z, ry, name, desc) {
  const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
  B("wood", x, y + 0.74, z, 2.0, 0.12, 0.95, { ry: ry || 0 });
  [-0.85, 0.85].forEach(o => B("darkWood", x + o * c, y + 0.37, z - o * s, 0.14, 0.74, 0.85, { ry: ry || 0 }));
  B("cream", x - 0.3 * c, y + 0.84, z + 0.3 * s, 0.7, 0.05, 0.5, { ry: ry || 0, nouv: 1 });
  S(x, z, Math.abs(c) > 0.7 ? 2.1 : 1.05, Math.abs(c) > 0.7 ? 1.05 : 2.1, y, y + 0.9);
  F("item", x, y, z, ry || 0, name, desc);
}
function cabinet(x, y, z, ry, name, desc, w) {
  w = w || 1.9;
  B("cabinetWood", x, y + 1.05, z, w, 2.1, 0.5, { ry: ry || 0 });
  [0.45, 1.1, 1.75].forEach(hh => B("wood", x, y + hh, z, w - 0.12, 0.08, 0.56, { ry: ry || 0 }));
  const c = Math.abs(Math.cos(ry || 0)) > 0.7;
  S(x, z, c ? w + 0.1 : 0.62, c ? 0.62 : w + 0.1, y, y + 2.15);
  F("cabinet", x, y, z, ry || 0, name, desc);
}
function bench(x, y, z, ry, name) {
  B("wood", x, y + 0.46, z, 1.9, 0.1, 0.52, { ry: ry || 0 });
  [-0.8, 0.8].forEach(o => {
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    B("darkWood", x + o * c, y + 0.22, z - o * s, 0.12, 0.44, 0.46, { ry: ry || 0 });
  });
  const c = Math.abs(Math.cos(ry || 0)) > 0.7;
  S(x, z, c ? 2.0 : 0.62, c ? 0.62 : 2.0, y, y + 0.55);
  F("chair", x, y, z, ry || 0, name || "長椅", "坐下來歇口氣，看著大廳人來人往。", { seatY: 0.52 });
}
function lockers(x, y, z, ry, n, name) {
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 0.62, c = Math.cos(ry), s = Math.sin(ry);
    const lx = x + o * c, lz = z - o * s;
    B(i % 2 ? "steel" : "darkSteel", lx, y + 0.95, lz, 0.56, 1.9, 0.45, { ry });
    B("brass", lx + Math.sin(ry) * 0.26, y + 1.05, lz + Math.cos(ry) * 0.26, 0.08, 0.22, 0.05, { ry, nouv: 1 });
  }
  const c = Math.abs(Math.cos(ry)) > 0.7;
  S(x, z, c ? n * 0.62 + 0.1 : 0.55, c ? 0.55 : n * 0.62 + 0.1, y, y + 1.95);
  F("cabinet", x, y, z, ry, name || "置物櫃", "櫃門上貼著名字，裡面是備用裝備與私人物品。");
}

export function register(context) { kernel = context; }

export async function init(context) {
  kernel = context;
  const cz = -27, FY = 1.72, GY = 4.7;

  /* ===== 血盟總部大廳：接待櫃台、檔案櫃、迴廊閱覽區 ===== */
  [-1, 1].forEach(sd => {
    const dx = sd * 6.0, dz = cz + 1.8;
    B("cabinetWood", dx, FY + 0.55, dz, 1.9, 1.1, 0.9);
    B("darkWood", dx, FY + 1.16, dz, 2.05, 0.12, 1.05);
    B("red", dx, FY + 0.62, dz + 0.48, 1.3, 0.5, 0.05, { nouv: 1 });
    S(dx, dz, 2.0, 1.0, FY, FY + 1.25);
    F("cabinet", dx, FY, dz, 0, "總部接待櫃台", "櫃台上是訪客登記簿與巡邏排班，值勤騎士剛離開一下。");
    cabinet(sd * 3.7, FY, cz - 4.55, 0, "大廳檔案櫃", "檔案櫃裡是歷屆攻略會議紀錄，按樓層編號排好。", 2.0);
    bench(sd * 6.5, GY, cz - 0.3, Math.PI / 2, "迴廊長椅");
  });
  desk(3.4, GY, cz - 3.05, 0, "迴廊閱覽桌", "閱覽桌上攤著西山地形圖，紅筆圈了白龍巢穴。");
  bench(3.4, GY, cz - 1.95 + 0.55, 0, "閱覽長椅");

  /* ===== 西翼：後段檔案室（隔牆+書架+書桌） ===== */
  wallZ(-13.2, 0.14, 2.7, [[-29.85, 0.8], [-27.85, 0.9]]); /* 門洞寬 1.15m */
  cabinet(-11.4, 0.14, -29.9, 0, "西翼檔案架", "檔案架上是血盟的人事與物資帳冊。", 2.2);
  desk(-11.9, 0.14, -28.0, Math.PI / 2, "檔案室書桌", "書桌上是待核的補給申請，印章還沒蓋。");
  /* ===== 東翼：醫務室（隔牆圍既有床）+ 置物櫃 + 長椅 ===== */
  wallZ(13.4, 0.14, 2.7, [[-29.95, 0.6], [-27.95, 0.9]]); /* 門洞寬 1.25m */
  cabinet(11.2, 0.14, -30.0, 0, "醫務藥櫃", "藥櫃裡是回復結晶與繃帶，標籤寫得整整齊齊。", 1.6);
  lockers(18.9, 0.14, cz + 4.65, 0, 5, "騎士置物櫃");
  bench(16.5, 0.14, cz + 3.6, 0, "宿舍長椅");

  /* ===== 鐵匠鋪：煤倉 / 辦公室 / 工作台 / 展示櫃（不動鐵砧與商店架） ===== */
  const fx = -31, fz = 17;
  wallZ(fx - 5.2, 0, 2.6, [[fz + 4.6, 1.6]], "stone");       /* 煤倉隔牆（門洞朝爐） */
  [[fx - 7.0, fz + 4.9], [fx - 6.1, fz + 5.1], [fx - 6.6, fz + 4.1]].forEach(p => {
    kernel.sph("black", p[0], 0.32, p[1], 0.62, { sy: 0.55, seg: 10 });
  });
  S(fx - 6.6, fz + 4.7, 2.2, 1.6, 0, 0.8);
  F("item", fx - 6.6, 0, fz + 4.7, 0, "煤倉", "煤堆旁放著鐵鏟，爐火一天要吃掉好幾車。");
  wallZ(fx + 3.6, 0, 2.6, [[fz + 4.4, 1.8]]);               /* 辦公室隔牆（夾層下） */
  desk(fx + 5.6, 0, fz + 4.7, 0, "工坊辦公桌", "桌上是訂單簿與未付的礦石帳，布洛克的字很潦草。");
  cabinet(fx + 7.35, 0, fz + 3.2, Math.PI / 2, "工坊文件櫃", "文件櫃裡是武器圖紙與客戶名單。", 1.7);
  B("darkWood", fx + 0.2, 0.5, fz + 4.9, 3.2, 1.0, 0.9);    /* 後牆工作台 */
  B("steel", fx - 0.7, 1.12, fz + 4.9, 0.7, 0.24, 0.5);
  B("brass", fx + 0.9, 1.14, fz + 4.85, 0.4, 0.28, 0.4);
  S(fx + 0.2, fz + 4.9, 3.3, 1.0, 0, 1.1);
  F("item", fx + 0.2, 0, fz + 4.9, 0, "後牆工作台", "工作台上是半成品劍胚與量具，刃口還沒開。");
  B("darkWood", fx + 4.2, 0.5, fz - 2.4, 2.2, 1.0, 0.85);   /* 展示櫃 */
  B("cream", fx + 4.2, 1.04, fz - 2.4, 2.05, 0.08, 0.72, { nouv: 1 });
  [-0.6, 0, 0.6].forEach(o => B("silver", fx + 4.2 + o, 1.3, fz - 2.4, 0.09, 0.45, 0.3, { nouv: 1 }));
  S(fx + 4.2, fz - 2.4, 2.3, 0.95, 0, 1.1);
  F("item", fx + 4.2, 0, fz - 2.4, 0, "成品展示櫃", "展示櫃裡是剛淬好的短劍，刃口亮得能照人。");

  /* ===== 軍需倉庫：前段辦公室 ===== */
  wallZ(29.5, 0, 2.7, [[16.7, 1.4], [19.6, 1.6]]); /* 門洞寬 1.4m */
  desk(27.8, 0, 17.4, Math.PI / 2, "軍需辦公桌", "桌上是領用登記簿，奧黛特的字跡一絲不苟。");
  cabinet(26.6, 0, 19.6, Math.PI / 2, "軍需文件櫃", "文件櫃裡是各隊的補給配額表。", 1.8);

  /* ===== 兵營：西側軍械間（門洞對齊 NPC 進門路徑 z=-30.1） ===== */
  wallZ(34.8, 0, 2.7, [[-31.9, 2.6], [-28.9, 1.0]]);
  lockers(33.6, 0, -32.6, 0, 4, "兵營置物櫃");
  B("darkWood", 33.4, 1.15, -28.6, 0.35, 2.3, 2.0);
  for (let i = 0; i < 4; i++) {
    B("silver", 33.65, 1.2, -29.3 + i * 0.46, 0.07, 1.7, 0.16, { nouv: 1 });
    B("brass", 33.65, 2.1, -29.3 + i * 0.46, 0.1, 0.09, 0.4);
  }
  S(33.45, -28.6, 0.7, 2.1, 0, 2.4);
  F("cabinet", 33.45, 0, -28.6, Math.PI / 2, "軍械架", "軍械架上是前鋒隊的備用劍盾，保養得很好。");
  lockers(38.6, 0, -21.45, 0, 6, "兵營置物櫃");
  bench(38.6, 0, -22.6, 0, "兵營長椅");

  /* ===== 浴場：更衣區置物櫃 + 屏風 ===== */
  lockers(-41.7, 0, -10, Math.PI / 2, 6, "浴場置物櫃");
  wallZ(-40.55, 0, 2.2, [[-12.9, 2.4]], "canvas");
  bench(-40.9, 0, -6.2, Math.PI / 2, "更衣長椅");

  /* ===== 公寓：臥室隔間（門洞對齊大門動線） ===== */
  wallZ(-34.2, 0, 2.7, [[-25.65, 8.5], [-19.15, 1.9]]); /* 門洞寬 1.3m 對齊大門 */
  cabinet(-32.6, 0, -29.6, 0, "公寓衣櫃", "衣櫃裡是換季衣物與一床備用棉被。", 1.8);

  kernel.flushBuckets();
  kernel.interiors055 = { rooms: ["總部接待", "西翼檔案室", "東翼醫務室", "鐵匠鋪煤倉", "鐵匠鋪辦公室",
    "軍需辦公室", "兵營軍械間", "浴場更衣區", "公寓臥室"] };
}
