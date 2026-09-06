# ImageURL — Self-hosted image URL service

Cloudflare R2を使わず、自宅サーバーの `Image/` に画像を保存する小規模向けサービスです。

## 主な機能

- アップロード前に画像名を変更
- `Image/*.png` / `Image/*.jpg` / `Image/*.webp` 等を確認
- 同名ファイルが存在する場合はアップロードを拒否
- 保存処理でも排他的作成を行い、同時アップロードによる上書きを防止
- PNG / JPG / JPEG / GIF / WebP / AVIF
- 1ファイル最大10MB
- 例: `https://img.example.com/Image/my_image.png`

## 起動

フロントエンドを変更した場合は、先にReact/TypeScriptを本番ビルドします。

```bash
npm install
npm run build
```

生成されたファイルは `public/` に配置されます。その後、バックエンドを起動します。

```bash
chmod +x run.sh
./run.sh
```

`http://SERVER_IP:8000` を開きます。

`./run.sh` は `.venv` がない場合だけ仮想環境を作成し、依存関係を確認してから
`0.0.0.0:8000` で起動します。起動後は別のターミナルで動作確認できます。

```bash
curl http://127.0.0.1:8000/api/health
```

## systemd

`systemd/image-url.service` の `YOUR_LINUX_USER` を実ユーザー名に変更して、

```bash
sudo cp systemd/image-url.service /etc/systemd/system/image-url.service
sudo systemctl daemon-reload
sudo systemctl enable --now image-url
```

## Cloudflare Tunnel

`cloudflared` を自宅サーバーにインストールし、既存Tunnelの設定へ以下を追加します。

```yaml
tunnel: YOUR_TUNNEL_ID
credentials-file: /home/YOUR_USER/.cloudflared/YOUR_TUNNEL_ID.json

ingress:
- hostname: img.suiten.site
  service: http://localhost:8000
- service: http_status:404
```

設定を確認してTunnelを起動します。

```bash
cloudflared tunnel ingress validate
cloudflared tunnel run YOUR_TUNNEL_NAME
```

systemdでImageURLを起動した後にTunnelも常時起動する場合は、`cloudflared service install`
を使い、Cloudflare Dashboardまたは `/etc/cloudflared/config.yml` で上記の転送先を設定します。
この方式なら自宅ルーターの80/443ポートを直接公開する必要はありません。

## GitHub

コードだけGitHubへ置き、画像本体は自宅サーバーに保存します。

```bash
git init
git add .
git commit -m "Initial ImageURL self-hosted"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

`Image/` の実画像は `.gitignore` によりGitHubへ送られません。

## D1について

この規模ならD1は必須ではありません。ファイルシステムそのものを画像の存在チェックに利用できます。

将来、投稿者・削除権限・アクセス数・管理画面などを追加する場合はSQLiteまたはD1をメタデータ用に追加できます。
