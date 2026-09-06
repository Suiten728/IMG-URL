import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";

const MAX_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState("");
  const [available, setAvailable] = useState(false);
  const [availability, setAvailability] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ url: string; filename: string; size: number } | null>(null);

  const extension = file ? ALLOWED_TYPES[file.type] : ".png";

  useEffect(() => {
    if (!file || !/^[A-Za-z0-9_-]{1,80}$/.test(name.trim())) {
      setAvailable(false);
      setAvailability(file ? "名前は英数字・_・-のみです。" : "");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/check-name", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ filename: `${name.trim()}${extension}` }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "名前を確認できませんでした。");
        setAvailable(data.available);
        setAvailability(data.available ? "✓ 使用できます" : "✕ その名前は既に使用されています。");
      } catch (requestError) {
        if ((requestError as Error).name === "AbortError") return;
        setAvailable(false);
        setAvailability("名前を確認できませんでした。");
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [extension, file, name]);

  function choose(selected: File | undefined) {
    if (!selected) return;
    if (!ALLOWED_TYPES[selected.type]) return setError("対応していない画像形式です。");
    if (selected.size > MAX_SIZE) return setError("画像サイズは10MB以下にしてください。");

    setError("");
    setFile(selected);
    setName(selected.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80) || "image");
    setResult(null);
    setPreview(URL.createObjectURL(selected));
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    choose(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  }

  async function upload() {
    if (!file || !available) return;
    setLoading(true);
    setError("");
    const filename = `${name.trim()}${extension}`;
    const form = new FormData();
    form.append("image", new File([file], filename, { type: file.type }));

    try {
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "アップロードに失敗しました。");
      setResult({ url: new URL(data.url, window.location.origin).href, filename: data.filename, size: data.size });
      setAvailable(false);
    } catch (uploadError) {
      setError((uploadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setFile(null);
    setPreview("");
    setName("");
    setAvailable(false);
    setAvailability("");
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function copyUrl() {
    if (!result) return;
    await navigator.clipboard.writeText(result.url);
  }

  return (
    <main>
      <header><a href="/">↗ ImageURL</a><span>Private Image Host</span></header>
      <section className="hero">
        <small>IMAGE HOSTING</small>
        <h1>画像を置いて、<em>URLにする。</em></h1>
        <p>画像名を自由に指定し、同名ファイルがないか確認してから保存できます。</p>
      </section>
      <section className="panel">
        <div
          className={`drop${dragging ? " drag" : ""}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          tabIndex={0}
          role="button"
        >
          <b>↑</b><strong>画像をドロップ</strong><span>またはクリックして選択</span>
          <button type="button" onClick={(event) => { event.stopPropagation(); inputRef.current?.click(); }}>画像を選択</button>
          <small>PNG / JPG / GIF / WebP / AVIF · 最大10MB</small>
          <input ref={inputRef} type="file" accept={Object.keys(ALLOWED_TYPES).join(",")} hidden onChange={onInputChange} />
        </div>

        {file && (
          <div className="editor">
            <div className="preview"><img src={preview} alt="preview" /></div>
            <div className="form">
              <label htmlFor="name">ファイル名</label>
              <div className="name"><input id="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /><span>{extension}</span></div>
              <small>英数字・_・-のみ。拡張子は自動設定。</small>
              <p className={available ? "available" : "unavailable"}>{availability}</p>
              <button type="button" disabled={!available || loading} onClick={upload}>{loading ? "アップロード中…" : "アップロードしてURLを発行"}</button>
              <button type="button" className="cancel" onClick={reset}>キャンセル</button>
            </div>
          </div>
        )}

        {loading && <div className="notice">アップロードしています…</div>}
        {result && <div className="result"><b>✓</b><div><small>GENERATED URL</small><div className="url"><input value={result.url} readOnly /><button type="button" onClick={copyUrl}>コピー</button></div><a href={result.url} target="_blank" rel="noopener">画像を開く ↗</a><p>{result.filename} · {result.size} bytes</p></div></div>}
        {error && <div className="error">{error}</div>}
      </section>
      <footer>ImageURL · Self-hosted / Cloudflare Tunnel compatible</footer>
    </main>
  );
}

export default App;