# 標準 65 骨最小樣件

[#668](https://github.com/waterdolphinkiller/sao-100-floors/issues/668) 的第一階段交付：65 個骨位加上一個素色測試人偶，供校對骨架與匯入流程。由 AI 協助製作。

| 檔案 | 內容 |
|---|---|
| `rig.glb` | 65 骨、單一蒙皮、4,008 點、7,682 三角面、一張 512 像素貼圖，272,576 bytes |
| `rig.glb.avatar.json` | 投稿欄位與 `rig.glb` 的 SHA-256 |
| `bones.json` | 每根骨的父骨、世界位置、相對位置、受它影響的點數 |

骨位直接讀 `scripts/avatar/rig/standard.json`（`standard-65-rc1`，SHA-256 `e592126fb3e1e317bc1ed8257e99edaf7d663cc5293d8def878c808d564a01dd`），人偶的外形配合骨位調整，骨位沒有動過。

## 重建

需要 Blender 4.5.18 LTS。檔案都在倉庫裡，不必另外下載。在專案根目錄執行：

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/avatar/rig/build.py -- 輸出資料夾
```

輸出三個交付檔與可編輯的 `rig.blend`。`rig.blend` 不收進倉庫。

`scripts/avatar/rig/base.npz` 是從原始素體取出的幾何。要從頭重做，準備下方那個 `Base_Male.vrm`，再執行 `python -I scripts/avatar/rig/extract.py Base_Male.vrm scripts/avatar/rig/base.npz`（Python 3.11、NumPy 2.2.6）。

## 檢查

```sh
node scripts/avatar/p3.mjs check docs/shared/avatar/submissions/rig.glb
python scripts/avatar/rig/check.py docs/shared/avatar/submissions/rig.glb
python -m unittest scripts/avatar/rig/test_check.py
blender -b --factory-startup --python-exit-code 1 -P scripts/avatar/rig/check.py -- docs/shared/avatar/submissions/rig.glb
```

第一行是正式驗證器，由 #667 提供，用 Node 24.21.0 執行。後三行是補充：逐骨比對名稱、父骨、位置、軸向、比例與綁定矩陣，缺骨、多骨或改名時會指出是哪一根。最後一行比對的是 Blender 重新匯入後的骨架。

`p3.mjs check` 顯示 `used: 64`，因為 `Root` 只負責整體位移，沒有綁任何點。

## 來源與授權

- 人偶基礎：VRoid Project 的 `Base_Male.vrm`，VRoidStudio-0.14.0 匯出，SHA-256 `ab9af434a229283c192546486f9e6eb9cd855bf7d8d45b5037ac211938cb903c`。檔案內的授權欄位是 `licenseName: CC0`，並註明可修改、可再散布、不需署名。
- 只取身體、臉、眼睛與眉毛的幾何。原始貼圖、頭髮、衣服、鞋子都沒有使用，貼圖由程式產生。
- 只適用這一個檔案。其他 VRoid 素體與範例的條款要另外查。
- 樣件本身以 CC0-1.0 提供。

## 限制

- 只供校對，不是正式角色。完整控制器與六組姿勢展示在樣件通過後再做。
- 靜止姿勢的轉角全為 0，所以每根骨在 Blender 裡都朝正上方，直接擺姿勢不順手，需要後續的控制器。
- 規格的拇指根部與其他指根同高，五指等長，手掌也較短，人偶的手因此比一般比例小。
- 下巴與眼睛只有簡單權重，沒有表情。
