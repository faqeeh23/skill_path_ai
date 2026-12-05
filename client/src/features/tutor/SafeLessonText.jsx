import { useState } from "react";

function CodeBlock({ text }) {
  const [status, setStatus] = useState("");
  const newline = text.indexOf("\n");
  const code =
    newline >= 0 && /^[a-z0-9+#.-]*$/i.test(text.slice(0, newline).trim())
      ? text.slice(newline + 1)
      : text;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Copy unavailable — select the code to copy it.");
    }
  }
  return (
    <div>
      <pre className="learning-code">
        <code>{code}</code>
      </pre>
      <button className="btn btn-ghost" type="button" onClick={copy}>
        Copy code
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
export default function SafeLessonText({ text = "" }) {
  return text.split(/```/g).map((part, index) =>
    index % 2 ? (
      <CodeBlock key={index} text={part} />
    ) : (
      <p key={index} dir="auto">
        {part
          .split(/(`[^`\n]+`)/g)
          .map((piece, i) =>
            piece.startsWith("`") && piece.endsWith("`") ? (
              <code key={i}>{piece.slice(1, -1)}</code>
            ) : (
              piece
            ),
          )}
      </p>
    ),
  );
}
