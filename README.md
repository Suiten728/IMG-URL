# ImageURL — Cloudflare Workers + R2

画像をCloudflare R2へアップロードし、直接表示できる公開URLを発行するWebアプリです。

## 生成されるURL

```text
https://img.example.com/32文字のランダムID.webp
```

WorkerがR2オブジェクトを配信するため、R2のファイル名を推測されにくい構成です。

## 仕様

- JPG / PNG / GIF / WebP / SVG / AVIF
- 最大10 MB / ファイル
- ドラッグ＆ドロップ
- スマホ対応
- URLコピー
- R2保存
- 長期キャッシュヘッダー
- ランダムな32文字ID
- 画像配信時のMIMEタイプ設定
- GitHub + Cloudflare Workers向け
- Worker経由でR2を読むため、R2バケット自体を公開する必要なし

## 1. R2 Bucketを作成

Cloudflare Dashboardで、

**R2 Object Storage → Create bucket**

からBucketを作成します。

例:

```text
suiten-image-storage
```

Bucket名は小文字・数字・ハイフンで3〜63文字にします。

またはWranglerから:

```bash
npx wrangler login
npx wrangler r2 bucket create suiten-image-storage
```

## 2. wrangler.jsoncを変更

次の部分を、実際のBucket名に変更します。

```jsonc
"r2_buckets": [
  {
    "binding": "IMAGES",
    "bucket_name": "YOUR_R2_BUCKET_NAME"
  }
]
```

例えば:

```jsonc
"r2_buckets": [
  {
    "binding": "IMAGES",
    "bucket_name": "suiten-image-storage"
  }
]
```

## 3. ローカル確認

```bash
npm install
npm run dev
```

Wranglerのローカル環境ではR2のローカル開発用ストレージが使用されます。

本番R2を使って確認したい場合は、Cloudflareの現在のWrangler仕様に合わせてremote binding等を利用してください。

## 4. GitHubへPush

```bash
git init
git add .
git commit -m "Initial ImageURL"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

## 5. Cloudflare Workersへ接続

Cloudflare Dashboard:

**Workers & Pages → Create application → Import a repository**

からGitHubリポジトリを選択します。

`wrangler.jsonc`をリポジトリに含めているため、Workerの設定はこのファイルを基準に管理できます。

CloudflareのGit連携UIでは設定項目の名称が変更される場合があります。

## 6. img.suiten.site を使う

今回のWorkerは、

```text
https://img.suiten.site/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.webp
```

のようなURLを発行する想定です。

### 方法A: Workerをカスタムドメインにする

Worker側に

```text
img.suiten.site
```

をCustom Domainとして追加します。

この場合、アップロードAPIも画像配信もWorkerを通ります。

この構成が、このアプリにはおすすめです。

### 方法B: R2のCustom Domainを直接使う

R2 Bucketの

**Settings → Custom Domains → Connect Domain**

から、

```text
img.suiten.site
```

をR2に直接接続する方法もあります。

ただしこのアプリはWorker経由で配信する設計なので、方法Aを推奨します。

## 7. URLの動作

アップロード:

```http
POST /api/upload
Content-Type: multipart/form-data
```

レスポンス:

```json
{
  "success": true,
  "key": "32文字のID.webp",
  "url": "https://img.suiten.site/32文字のID.webp"
}
```

画像取得:

```http
GET /32文字のID.webp
```

## セキュリティ・運用上の注意

このアプリは「誰でもアップロードできる画像ホスティング」になります。

そのため、公開運用する場合は以下の追加対策を推奨します。

- 1IPあたりのアップロード回数制限
- Cloudflare WAF / Rate Limiting
- ファイルサイズ制限
- MIMEタイプ・拡張子検証
- 必要ならログ・削除機能
- 管理者用の画像一覧・削除画面
- 必要ならCloudflare Turnstile
- 利用規約・削除依頼窓口

現在の実装では10 MB/ファイル制限と許可MIMEタイプ検証を行っています。

## 重要

R2 Bucketを公開Bucketにする必要はありません。

WorkerにR2 bindingを設定し、

```text
IMAGES
```

としてアクセスします。

R2の認証情報やAccess Keyをブラウザへ渡す必要もありません。
