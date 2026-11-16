#!/usr/bin/env bash
# Build the submission folder and ZIP from the current project.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="${1:-2B_250195835_250266838}"
OUT="$ROOT/submission"
DEST="$OUT/$NAME"

command -v zip >/dev/null || { echo "zip is required" >&2; exit 1; }
test -f "$ROOT/Report/項目報告.docx" || { echo "Missing Report/項目報告.docx" >&2; exit 1; }
test -f "$ROOT/database.sql" || { echo "Missing database.sql" >&2; exit 1; }
test -d "$ROOT/images" || { echo "Missing images/" >&2; exit 1; }

rm -rf "$DEST" "$OUT/$NAME.zip"
mkdir -p "$DEST/Demo Video" "$DEST/PHP" "$DEST/API" "$DEST/frontend" "$DEST/images" "$DEST/tests" "$DEST/Report" "$DEST/deploy"

rsync -a --exclude '.DS_Store' "$ROOT/PHP/" "$DEST/PHP/"
rsync -a --exclude '.DS_Store' "$ROOT/API/" "$DEST/API/"
rsync -a --exclude '.DS_Store' "$ROOT/frontend/" "$DEST/frontend/"
rsync -a --exclude '.DS_Store' "$ROOT/tests/" "$DEST/tests/"
rsync -a --exclude '.DS_Store' --exclude '_*.png' "$ROOT/images/" "$DEST/images/"
cp "$ROOT/Report/項目報告.docx" "$DEST/$NAME.docx"
cp "$ROOT/Report/項目報告.md" "$DEST/Report/project-report.md"
cp "$ROOT/database.sql" "$DEST/database.sql"
cp "$ROOT/README.md" "$DEST/README.md"
cp "$ROOT/index.php" "$DEST/index.php"
cp "$ROOT/docker-compose.yml" "$DEST/docker-compose.yml"
rsync -a --exclude '.DS_Store' "$ROOT/docker/" "$DEST/docker/"
rsync -a --exclude '.DS_Store' "$ROOT/deploy/" "$DEST/deploy/"

cp "$ROOT/Demo/示範影片流程.md" "$DEST/Demo Video/demo-script.md"

cat > "$DEST/Demo Video/README.txt" <<'TXT'
請把不超過 3 分鐘的示範影片放在這個資料夾。
建議檔名：demo.mp4
示範次序：瀏覽及篩選 → 註冊 → 登入 → 新增 → 查看詳情 → 編輯 → 刪除
→ 驗證錯誤 → 過期 token → 管理員權限 → 登出 → 手機版面。
TXT

cat > "$DEST/SUBMISSION_CHECKLIST.md" <<'TXT'
# 提交前檢查

- [ ] 補上組員姓名、班別，並把資料夾和 Word 檔名改成講師要求的格式。
- [ ] 使用講師提供的報告範本，重新整理 `項目報告.docx`。
- [ ] 錄製不超過 3 分鐘的示範影片，放入 `Demo Video/demo.mp4`。
- [ ] 用 VM 的實際網址重新執行一次 API 整合測試。
- [ ] 確認 `database.sql` 已包含最新資料，並且沒有測試帳戶或 token。
- [ ] 確認 ZIP 內沒有 `.env`、密碼、token 或私人檔案。
- [ ] 檢查 ZIP 在另一部電腦解壓後可以開啟前端和報告。

## 示範帳戶

| 使用者名稱 | 角色 |
| --- | --- |
| demo_teacher | user |
| demo_student | user |
| demo_admin | admin |

密碼不寫入提交檔；示範時由組員輸入。

## VM

<http://172.27.13.40:8081/frontend/>
TXT

cd "$OUT"
zip -qr "$NAME.zip" "$NAME"
echo "Folder: $DEST"
echo "ZIP:    $OUT/$NAME.zip"
du -sh "$DEST" "$OUT/$NAME.zip"
