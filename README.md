# 課伴庫

這是學習資源分享平台的開發版本。訪客可以瀏覽資源，普通用戶可以管理自己的資源，管理員可以管理所有資源。

## 項目內容

- `frontend/`：網頁介面和前端測試，詳見 [前端說明](frontend/README.md)。
- `API/`：Flight PHP API 和部署說明，詳見 [API 說明](API/README.md)。
- `PHP/`：資料表結構、API 實作及建立管理員的程式。
- `tests/`：需要連接實際伺服器的 API 整合測試，詳見 [測試說明](tests/README.md)。
- `Report/`：項目建議書。

## 開始前需要設定

1. 在 `frontend/src/config.mjs` 設定兩位組員的完整 student ID；後端環境變數也必須設定相同的 ID 和次序。現有值只是佔位符，不能作為最終提交。
2. 在提供的 Ubuntu Server 上確認 PHP、`pdo_mysql`、Composer、Flight PHP、MariaDB 和 Apache 設定。跟隨 API 說明安裝依賴、建立資料表和管理員帳戶，並配置 HTTPS。
3. 不要將資料庫密碼或其他秘密寫入項目檔案、截圖或提交檔案。測試應使用獨立的測試資料庫。

## 測試

可以在有 Node.js 的電腦執行前端測試：

```sh
node --test frontend/tests/*.test.mjs
```

完整 API 測試需要已啟動的後端、測試資料庫和實際 API 設定；執行方式和測試會留下的帳戶詳見 [測試說明](tests/README.md)。在 VM 完成設定並測試之前，不能視為部署或整合已驗證。
