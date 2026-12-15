import { useEffect, useState } from "react";
import { uploadService } from "../../api/services";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};
const ALLOWED_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

function fileMimeType(file) {
  if (file.type) return file.type;
  const extension = file.name.split(".").pop().toLowerCase();
  return MIME_BY_EXTENSION[extension] || "";
}

function matchesAccept(file, mimeType, accept) {
  return accept.split(",").some((item) => {
    const rule = item.trim().toLowerCase();
    if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith("/*")) return mimeType.startsWith(rule.slice(0, -1));
    return rule === mimeType;
  });
}

export default function FileUpload({ value = "", onChange, accept = "image/*,.pdf", invalid }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedFile || !fileMimeType(selectedFile).startsWith("image/")) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  async function selectFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const mimeType = fileMimeType(file);
    if (file.size > MAX_FILE_SIZE) {
      setError("Choose a file that is 5 MB or smaller.");
      return;
    }
    if (!ALLOWED_TYPES.has(mimeType) || !matchesAccept(file, mimeType, accept)) {
      setError("Choose a supported image or PDF file.");
      return;
    }

    setSelectedFile(file);
    setError("");
    setBusy(true);
    try {
      const uploaded = await uploadService.upload(file, mimeType);
      if (!uploaded?.file_path) throw new Error("The server did not return the uploaded file path.");
      onChange(uploaded.file_path);
    } catch (uploadError) {
      setError(uploadError.message || "The file could not be uploaded. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function clearFile() {
    setSelectedFile(null);
    setError("");
    onChange("");
  }

  const displayName = selectedFile?.name || value.split("/").pop();
  const message = error || invalid;

  return (
    <div className="stack-sm">
      {previewUrl ? (
        <img
          src={previewUrl}
          alt="Selected upload preview"
          style={{ width: 120, height: 90, objectFit: "contain", borderRadius: 8 }}
        />
      ) : null}
      <div className="row-sm row-wrap">
        <input
          type="file"
          accept={accept}
          onChange={selectFile}
          disabled={busy}
          aria-invalid={Boolean(message)}
          aria-describedby={message ? "file-upload-error" : undefined}
        />
        {busy ? <span className="small muted">Uploading…</span> : null}
        {!busy && value ? (
          <>
            <span className="small muted">Uploaded: {displayName}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFile}>Remove</button>
          </>
        ) : null}
      </div>
      {message ? <span id="file-upload-error" className="field-error" role="alert">{message}</span> : null}
      <span className="tiny muted">Images and PDFs up to 5 MB.</span>
    </div>
  );
}