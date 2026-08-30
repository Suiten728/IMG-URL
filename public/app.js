const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");
const selected = document.getElementById("selected");
const preview = document.getElementById("preview");
const fileName = document.getElementById("fileName");
const fileMeta = document.getElementById("fileMeta");
const uploadBtn = document.getElementById("uploadBtn");
const cancelBtn = document.getElementById("cancelBtn");
const progress = document.getElementById("progress");
const result = document.getElementById("result");
const urlOutput = document.getElementById("urlOutput");
const copyBtn = document.getElementById("copyBtn");
const openBtn = document.getElementById("openBtn");
const resultMeta = document.getElementById("resultMeta");
const message = document.getElementById("message");
const errorBox = document.getElementById("error");

let selectedFile = null;

dropzone.addEventListener("click", () => fileInput.click());

dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener("change", () => {
  if (fileInput.files?.[0]) selectFile(fileInput.files[0]);
});

["dragenter", "dragover"].forEach(type => {
  dropzone.addEventListener(type, event => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach(type => {
  dropzone.addEventListener(type, event => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
  });
});

dropzone.addEventListener("drop", event => {
  const file = event.dataTransfer.files?.[0];
  if (file) selectFile(file);
});

uploadBtn.addEventListener("click", upload);
cancelBtn.addEventListener("click", reset);

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(urlOutput.value);
    message.textContent = "URLをコピーしました。";
  } catch {
    urlOutput.focus();
    urlOutput.select();
    document.execCommand("copy");
    message.textContent = "URLをコピーしました。";
  }
});

function selectFile(file) {
  clearError();

  const allowed = [
    "image/jpeg", "image/png", "image/gif",
    "image/webp", "image/svg+xml", "image/avif"
  ];

  if (!allowed.includes(file.type)) {
    showError("対応していない画像形式です。");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    showError("画像サイズは10 MB以下にしてください。");
    return;
  }

  selectedFile = file;
  fileName.textContent = file.name;
  fileMeta.textContent = `${file.type} · ${formatBytes(file.size)}`;

  const reader = new FileReader();
  reader.onload = () => {
    preview.src = reader.result;
  };
  reader.readAsDataURL(file);

  selected.classList.remove("hidden");
  result.classList.add("hidden");
}

async function upload() {
  if (!selectedFile) return;

  clearError();
  progress.classList.remove("hidden");
  uploadBtn.disabled = true;
  uploadBtn.style.opacity = ".6";

  const form = new FormData();
  form.append("image", selectedFile);

  try {
    const response = await fetch("/api/upload", {
      method: "POST",
      body: form
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || `Upload failed (${response.status})`);
    }

    urlOutput.value = data.url;
    openBtn.href = data.url;
    resultMeta.textContent = `${data.type} · ${formatBytes(data.size)}`;
    message.textContent = "";
    result.classList.remove("hidden");
  } catch (error) {
    showError(error.message || "アップロードに失敗しました。");
  } finally {
    progress.classList.add("hidden");
    uploadBtn.disabled = false;
    uploadBtn.style.opacity = "";
  }
}

function reset() {
  selectedFile = null;
  fileInput.value = "";
  preview.src = "";
  selected.classList.add("hidden");
  result.classList.add("hidden");
  clearError();
}

function showError(text) {
  errorBox.textContent = text;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
