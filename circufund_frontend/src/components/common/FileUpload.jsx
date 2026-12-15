import { useEffect, useRef, useState } from "react";
import { uploadService } from "../../api/services";
import { Icon } from "./Icons";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Upload one image/PDF. Calls onChange(file_path) after the upload endpoint answers.
 * ID images are sensitive: the real backend must store them outside the public web root.
 */
export default function FileUpload({ value, onChange, accept = "image/*,.pdf", label = "Choose file", invalid }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [name, setName] = useState(value ? value.split("/").pop() : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => {
    if (!value) {
      setName("");
      setPreview(null);
    }
  }, [value]);

  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError("File is larger than 5 MB.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await uploadService.upload(file);
      setName(file.name);
      setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
      onChange(result.file_path);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-sm">
      <div className="file-drop" style={invalid ? { borderColor: "rgba(248,113,113,0.7)" } : undefined}>
        {preview ? <img src={preview} alt="" /> : <span className="file-thumb"><Icon name={value ? "file" : "upload"} /></span>}
        <div className="grow">
          <div className="small strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {name || "No file selected"}
          </div>
          <div className="tiny muted">JPG, PNG or PDF · up to 5 MB</div>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => inputRef.current.click()} disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="upload" size={14} />} {value ? "Replace" : label}
        </button>
        {value ? (
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => onChange("")} aria-label="Remove file">
            <Icon name="x" size={14} />
          </button>
        ) : null}
        <input ref={inputRef} type="file" accept={accept} hidden onChange={pick} />
      </div>
      {error ? <span className="field-error">{error}</span> : null}
    </div>
  );
}
