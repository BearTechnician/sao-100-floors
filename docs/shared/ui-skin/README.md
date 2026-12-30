---
ai_assisted: true
human_reviewed: false
---
# 共用介面風格（ui-skin）

替介面換外觀的模組，有兩款，玩家可以隨時切換：

| 代號 | 名稱 | 樣子 |
| --- | --- | --- |
| `white` | 白色浮列 | 場景上只留淡淡的影子和白字；要按、要讀的東西是不透明的白色橫條，深灰字。 |
| `holo` | 全息投影 | 深色半透明玻璃、細亮邊、切角；寬螢幕上左右兩側輕微側傾。 |

左邊是 `white`，右邊是 `holo`（第 15 層實際畫面）：

![探索與首領戰](preview/play.jpg)

![選單](preview/menu.jpg)

![手機直式](preview/phone.jpg)

樓層只帶自己的主色。每層有自己的切換開關，選擇也分開記住：在一層換了，其他樓層不會跟著變。來源：第 15 層。

## 和其他共用模組的分工

本模組只管外觀，不建立選單，也不處理按鍵、血量或存檔。

| 模組 | 接上之後 |
| --- | --- |
| [aincrad-ui](../aincrad-ui/README.md)（S02 選單） | 選單、設定頁、`.row` 換外觀。`menu.css` 會先停用，`dispose()` 或載入失敗時恢復。 |
| [status-hud](../status-hud/README.md)（S36） | `status-hud.js` 與 `boss-bar.js` 的部分換字型與顏色，位置不變。`frame.js` 的外框與觸控鍵、`menu-frame.js` 不換，用到這個外框的樓層（例如第 24、74、85 層）會只換一部分。 |
| [aincrad-hud](../aincrad-hud/README.md)（S08 觸控） | 換搖桿與按鈕的外觀，位置與編輯版面不變。 |

這三個模組的程式都沒有改動。沒有接入本模組的樓層不受影響。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `skin.js` | `createUiSkin(config)`、`SKINS`、`KEY`、`skinKey`、`DEFAULT_ACCENT`、`isSkin`、`inkOn`、`firstSkin`。 |
| `skin.css` | 變數、元件，以及 `white` 的外觀。 |
| `holo.css` | `holo` 的外觀，要放在 `skin.css` 後面。 |
| `glyphs.js` | 12 個實心圖示：`glyph(名稱)`、`paintGlyphs(根節點)`、`glyphNames`。可以不用。 |
| `example.html` | 不載入任何樓層的示範頁，`?skin=holo` 直接看第二款。 |
| `tests/` | `node --test "docs/shared/ui-skin/tests/*.test.mjs"` |

## 最小接法：已經用共用選單的樓層

```js
import { createUiSkin } from '../../shared/ui-skin/skin.js';

const skin = createUiSkin({ accent: '#f7a51c' });        // 本層主色，#rgb 或 #rrggbb
// 設定頁：把切換開關放在最前面
const settingsHtml = () => skin.control() + settingsPanel(prefs);
```

樣式表會自己載入。想避免開場瞬間沒有樣式，就先寫在 `<head>`，模組看到已經有了便不會重複載入：

```html
<html data-ui-skin="white" data-ui-panel="sheet">
<link rel="stylesheet" href="../../shared/ui-skin/skin.css">
<link rel="stylesheet" href="../../shared/ui-skin/holo.css">
```

樓層自己的樣式表放在這兩個後面。

## 設定

| 參數 | 說明 |
| --- | --- |
| `accent` | 主色。一個顏色，或兩款各一個：`{ white:'#f7a51c', holo:'#4fd2f7' }`。主色上的字會自動選深色或白色。 |
| `floor` | 哪一層的選擇，例如 `15`。省略時從網址的 `/floor-015/` 或 `?floor=15` 判斷；同一層的多個頁面（探索頁、Boss 頁）因此共用同一個選擇。 |
| `fallback` | 本層玩家還沒選過時用哪一款，預設 `white`。 |
| `panel` | `sheet`（預設）：選單內容放在一整張面板上，適合現有頁面。`open`：不放面板，適合整頁都用下方元件組成的樓層。 |
| `lean` | 預設 `true`。`false`：`holo` 在寬螢幕不側傾，適合有影片、canvas 或下拉選單的頁面。 |
| `lang` | `zh` 或 `en`，影響切換開關的字。 |
| `onChange(id)` | 換款之後呼叫。畫在 canvas 上的東西可以在這裡重畫。 |
| `storage` | 預設 `localStorage`；`null` 表示不記住。 |

回傳：

| 成員 | 說明 |
| --- | --- |
| `id`、`on` | 目前款式；是否已經生效。 |
| `ready` | Promise，成功為 `true`，樣式載入失敗為 `false`。 |
| `use(id)`、`next()` | 換成指定的或下一款並記住。沒有改變或代號不存在時回傳 `false`。 |
| `control()` | 設定頁的一列切換開關（可信任的 HTML 字串）。點擊由模組處理，樓層不用接。最外層是 `.us-skin-line`，不含任何 `ac-*` class，樓層用 `querySelector('.ac-settings')` 仍會找到共用設定頁。樣式載入失敗或 `dispose()` 之後是空字串。 |
| `setLang(lang)` | 換語言，已經畫出來的切換開關也會跟著換。`settingsPanel()` 的字仍由樓層自己翻譯。 |
| `dispose()` | 移除監聽、樣式與屬性，恢復原本的 `menu.css`。 |

頁面上任何按鈕也能切換：`data-ui-skin-next`（換下一款）、`data-ui-skin-set="holo"`（指定一款）。`data-ui-skin-next` 按鈕的提示文字由模組寫。

決定順序：網址 `?skin=` → 玩家在本層選過的（`localStorage` 的 `aincrad-ui.skin.v1.015`，結尾是樓層）→ `fallback`。網址只供預覽，不會存起來。

## 畫面元件

都是普通 HTML 加上 class，兩款共用同一份標記。位置由樓層決定，例如 `position:absolute`。完整寫法見 `example.html`。

| class | 用途 |
| --- | --- |
| `us-plate`（`us-name`、`us-hp`、`us-hp-track[data-zone=ok\|warn\|danger]`、`us-hp-fill`、`us-hp-trail`、`us-sp`、`us-plate-tag`） | 名字、血條、體力 |
| `us-state`＋`us-chip`、`us-quest` | 狀態提示、目前目標 |
| `us-map`（`us-map-dial`、`us-map-canvas`、`us-map-ring`）、`us-zone` | 圓形小地圖、外圈倒數、地名 |
| `us-slots`＋`us-slot`（`active`、`out`） | 武器與道具欄 |
| `us-skills`＋`us-skill`（`--cd` 1→0、`cooling`、`held`、`burst ready`） | 技能與冷卻 |
| `us-orb`（`main`、`active`）、`us-btn`（`main`） | 圓鈕、一般按鈕 |
| `us-prompt`、`us-toasts`＋`us-toast`（`good`、`loot`、`warn`、`skill`）、`us-hints`、`us-key` | 互動提示、訊息、按鍵說明 |
| `us-combo`、`us-callout`、`us-dmg` | 連擊、招式名稱、傷害數字 |
| `us-boss`（`us-boss-title`、`us-boss-rail`、`us-boss-fill`、`us-boss-teeth`＋`us-tooth`） | 首領血條與剩餘條數 |
| `us-card`、`us-label`、`us-tag`、`us-meter`、`us-facts`、`us-picks`、`us-status` | 選單頁面內的卡片、小標、標籤、進度、數值、選項、角色狀態 |
| `us-confirm`＋`us-confirm-choice` | 確認視窗的內容 |
| `us-lean-l`、`us-lean-r` | `holo` 在寬螢幕時往內側傾；`white` 沒有作用 |

樓層自訂的東西請用變數上色，換款時才會跟著變：`--us-accent` 主色、`--us-on` 主色上的字、`--us-sheet` 卡片底、`--us-window` 不透明視窗底、`--us-inset` 凹槽底、`--us-ink`／`--us-ink-2` 卡片上的字、`--us-rule` 分隔線、`--us-light` 場景上的字、`--us-shade` 場景上字的陰影、`--us-pick` 選取底、`--us-mark`／`--us-mark-ink` 重點底與字、`--us-font`／`--us-serif` 字型。

## 注意

- **寫死的深色字**：`holo` 的卡片是深色。樓層頁面若寫死 `color:#333` 之類的字色，切到 `holo` 會看不清楚，要改用 `--us-ink`。寫死的淺色底也一樣，改用 `--us-inset`。
- 樓層對 `.ac-menu` 的舊樣式若比本模組優先，會留下舊外觀。接入時把只改外觀的規則移除，保留版面規則。
- **`#window` 之類的 ID 選擇器一定會蓋過本模組**，和樣式表的順序無關。例如 `#window nav button`、`#window .ac-settings .ac-line`。接入前先在樓層的 CSS 搜尋 `#window`，把只改外觀的規則刪掉，或把 `#window` 換成 `.ac-menu`。某個地方換款後沒有變，就用開發者工具看是哪一條規則生效。
- 選單面板預設寬 `clamp(500px, 45vw, 860px)`，1280 寬的畫面約 576px，扣掉內距剩 528px。有雙欄、表格或地圖的頁面可以在自己的 CSS 加寬：`.ac-menu { --us-panel-w: min(860px, 70vw); }`。視窗寬度在 1080px 以下時面板會自動填滿，不看這個值。
- **主色太淺或太深時，`white` 要另外選一個**。實測太淺的主色（`#e8f4ff`、`#ffe95c`）用在卡片上的重點字，對比只有 2.6～2.8；太深的（`#143a8c`、`#7a1020`）用在場景上的重點字，只有約 2。`holo` 會自動調亮，同樣的顏色都在 3.9 以上。用 `accent: { white, holo }` 分開給。
- `us-hp-fill` 可以用 `width` 或 `transform:scaleX()` 更新。
- 字型用頁面已載入的 Saira 與 Noto Sans TC，本模組不下載字型；沒有時使用系統字型。
- 顏色混合使用 `color-mix()`，需要 2023 年之後的瀏覽器（Chrome 111、Safari 16.2、Firefox 113）。
- `prefers-reduced-motion` 或 `<body class="still">` 時停止動畫。

## 失敗時

`skin.css` 載不到時，頁面保留原本的外觀，`menu.css` 不會被停用，`ready` 為 `false`。只有 `holo.css` 載不到時，固定用 `white`，切換沒有作用。兩種情形主控台都有一則警告。瀏覽器不准存資料時仍可切換，只是下次開啟會回到預設。

## 驗法

1. `node --test "docs/shared/ui-skin/tests/*.test.mjs"`。
2. 開 `example.html`，用切換開關來回切換，重新整理後仍是剛才選的那款；同一頁的另一個分頁同時改變。再開另一個接入的樓層，款式不受影響。
3. 在自己的樓層用 `?skin=white` 和 `?skin=holo` 各看一次每個選單分頁，確認字都讀得到。
4. 用開發者工具的 Block request 擋掉 `skin.css`，選單應維持原本的外觀並可正常操作；只擋 `holo.css` 時應固定為 `white`。
5. 手機直式、橫式、鍵盤焦點各看一次。
