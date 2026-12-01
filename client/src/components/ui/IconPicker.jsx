import { useEffect, useState } from "react";
import { faCode } from "@fortawesome/free-solid-svg-icons";
import { getIcons } from "../../features/services/iconService";
import { Icon } from "./SharedUi";

const modes = [
  ["keep", "Keep current"],
  ["library", "SVG library"],
  ["upload", "Upload image"],
  ["remove", "No icon"],
];
const pageSize = 48;

function IconPreview({ url, size = 40, lazy = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="icon-preview-fallback" title="Image unavailable"><Icon icon={faCode} /></span>;
  return <img src={url} alt="" width={size} height={size} loading={lazy ? "lazy" : undefined} onError={() => setFailed(true)} />;
}

export default function IconPicker({
  value, onChange, currentIconUrl = null, currentLibraryIcons, multiple = false, disabled = false, automaticIcon,
}) {
  const [icons, setIcons] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(pageSize);
  const { mode } = value;

  useEffect(() => {
    if (mode !== "library" || icons !== null) return;

    const controller = new AbortController();
    getIcons(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setIcons(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Couldn’t load the icon library.");
      });
    return () => controller.abort();
  }, [mode, icons, attempt]);

  const query = search.trim().toLowerCase();
  const results = icons?.filter((icon) => icon.name.toLowerCase().includes(query));

  function changeMode(nextMode) {
    if (nextMode === mode) return;
    setError("");
    const existing = nextMode === "library" && multiple ? currentLibraryIcons : undefined;
    onChange({ mode: nextMode, key: "", url: null, file: null, icons: existing });
  }

  const selected = value.icons ?? [];

  function selectIcon(icon) {
    if (!multiple) {
      onChange({ mode: "library", key: icon.key, url: icon.url, file: null });
      return;
    }

    const icons = selected.some(({ key }) => key === icon.key)
      ? selected.filter(({ key }) => key !== icon.key)
      : [...selected, { key: icon.key, url: icon.url }];
    onChange({ mode: "library", key: "", url: null, file: null, icons });
  }

  function retry() {
    setError("");
    setAttempt((previous) => previous + 1);
  }

  return (
    <fieldset className="icon-picker" disabled={disabled}>
      <legend>Icon</legend>
      <div className="icon-picker-tabs" role="group" aria-label="Icon source">
        {modes.map(([key, label]) => (
          <button key={key} type="button" className="icon-tab" aria-pressed={mode === key} onClick={() => changeMode(key)}>
            {key === "remove" && automaticIcon ? "Use automatic" : label}
          </button>
        ))}
      </div>

      {mode === "keep" && (
        <div className="icon-preview">
          {currentLibraryIcons?.length ? currentLibraryIcons.map(({ key, url }) => <IconPreview key={key} url={url} />)
            : currentIconUrl ? <IconPreview key={currentIconUrl} url={currentIconUrl} /> : automaticIcon ?? <Icon icon={faCode} />}
          <span>{currentLibraryIcons?.length > 1 ? "Current icons" : currentLibraryIcons?.length || currentIconUrl ? "Current icon" : automaticIcon ? "Automatic icon" : "Default icon"}</span>
        </div>
      )}

      {mode === "library" && (
        <>
          {multiple && <p>Select the technology logos for this career goal. Click a selected logo to remove it.</p>}
          <label>
            Search technology icons
            <input type="search" placeholder="Search React, Laravel…" value={search}
              onChange={(event) => { setSearch(event.target.value); setLimit(pageSize); }} />
          </label>
          {error && (
            <div className="icon-picker-feedback">
              <p role="alert">{error}</p>
              <button type="button" className="icon-tab" onClick={retry}>Try again</button>
            </div>
          )}
          {!results && !error && <p role="status">Loading icons…</p>}
          {results?.length === 0 && <p role="status">No icons match your search. Try a technology name.</p>}
          {results?.length > 0 && (
            <>
              <p className="admin-record-count" role="status">
                Showing {Math.min(limit, results.length)} of {results.length} icons
              </p>
              <div className="icon-grid" role="group" aria-label="Technology icons">
                {results.slice(0, limit).map((icon) => (
                  <button key={icon.key} type="button" className="icon-option"
                    aria-pressed={multiple ? selected.some(({ key }) => key === icon.key) : value.key === icon.key}
                    onClick={() => selectIcon(icon)}>
                    <IconPreview url={icon.url} lazy />
                    <span>{icon.name}</span>
                    <small>{icon.variant}</small>
                  </button>
                ))}
              </div>
              {results.length > limit && (
                <button type="button" className="icon-tab" onClick={() => setLimit((previous) => previous + pageSize)}>
                  Load more
                </button>
              )}
            </>
          )}
          {multiple && selected.length > 0 && (
            <div className="icon-preview" role="group" aria-label="Selected icons">
              {selected.map(({ key, url }) => (
                <button key={key} type="button" className="icon-tab" aria-label={`Remove ${key}`}
                  onClick={() => selectIcon({ key, url })}>
                  <IconPreview url={url} />
                </button>
              ))}
            </div>
          )}
          {!multiple && value.url && (
            <div className="icon-preview">
              <IconPreview key={value.url} url={value.url} />
              <span>Selected icon</span>
            </div>
          )}
        </>
      )}

      {mode === "upload" && (
        <label>
          Upload custom icon
          <input type="file" accept="image/png,image/jpeg,image/webp"
            onChange={(event) => onChange({ mode: "upload", key: "", url: null, file: event.target.files?.[0] ?? null })} />
          <small>PNG, JPEG, or WebP. Up to 1 MB.</small>
        </label>
      )}

      {mode === "remove" && (automaticIcon
        ? <div className="icon-preview">{automaticIcon}<span>Automatic icon</span></div>
        : <p>The default icon will be displayed.</p>)}
    </fieldset>
  );
}
