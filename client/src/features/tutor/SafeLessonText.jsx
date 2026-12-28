import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyText({ text, label }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Select text to copy");
    }
  }
  return (
    <button className="tutor-copy" type="button" onClick={copy} aria-live="polite">
      {status === "Copied" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {status || label}
    </button>
  );
}

function CodeBlock({ text }) {
  const fence = text.match(/^([a-z0-9+#.-]*)[ \t]*\r?\n/i);
  const code = text.slice(fence?.[0].length ?? 0);
  return (
    <div className="tutor-code" dir="ltr">
      <div className="tutor-code-bar">
        <span>{fence?.[1] || "Code"}</span>
        <CopyText text={code} label="Copy code" />
      </div>
      <pre className="learning-code" tabIndex={0} aria-label="Code example">
        <code>{code}</code>
      </pre>
    </div>
  );
}
export default function SafeLessonText({ text = "" }) {
  return text.split(/```/g).map((part, index) =>
    index % 2 ? (
      <CodeBlock key={index} text={part} />
    ) : part.trim().split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph, line) => (
      <p key={`${index}-${line}`} dir="auto">
        {paragraph.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((piece, i) => {
          if (i % 2 === 0) return piece;
          return piece.startsWith("`")
            ? <code key={i} dir="ltr">{piece.slice(1, -1)}</code>
            : <b key={i}>{piece.slice(2, -2)}</b>;
        })}
      </p>
    )),
  );
}
