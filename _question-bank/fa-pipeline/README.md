# 官方財務分析：照片 → 新站資料

- `parts/b6-*`、`parts/b7-*`：子代理從照片轉錄的原稿（`-q.txt` 題目、`-kp.html` 知識點）。b6＝書 p1–95、b7＝書 p96–190。
- `fa_build.py`：把原稿合併成 `app/public/data/bank-fin/*.json`、`app/public/content/bank-fin/*.html`，並更新 `data/catalog.json`。
  - 改檔案路徑：`P` 指向 parts 資料夾；`OUT` 指向 `app/public/`。
  - `CH` 對照章次與章名；`PREFER`、`FIXES`、`FORCE_APPEND` 是對照照片後的人工修正。
  - 試題範例的解析放在 `fa_extra.json`（key：`章|頁|題幹開頭`）。
- `whyfrac.py`：把解析裡的除法轉成直式分數。
- 新批次：照片放桌面 → 縮圖 → 子代理轉錄成 `parts/b8-*` → 在 `fa_build.py` 的 glob 加上 b8 → 補 `CH` 章名與範例解析 → 執行。
