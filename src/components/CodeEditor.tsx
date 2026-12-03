"use client";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import { useMemo } from "react";

const theme = EditorView.theme({
  "&": { fontSize: "15px", backgroundColor: "#ffffff", height: "100%" },
  ".cm-content": { fontFamily: "var(--font-mono)", padding: "12px 0" },
  ".cm-gutters": { backgroundColor: "#f7f9fb", color: "#7b869c", border: "none", borderRight: "1px solid #dce3ea" },
  ".cm-activeLine": { backgroundColor: "#f3f6fb" },
  ".cm-activeLineGutter": { backgroundColor: "#eaeff6" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { lineHeight: "1.6" },
});

export function CodeEditor({
  value,
  onChange,
  blockPaste = false,
  onBlockedPaste,
  readOnly = false,
  height = "360px",
  label = "Code editor",
}: {
  value: string;
  onChange?: (v: string) => void;
  blockPaste?: boolean;
  onBlockedPaste?: () => void;
  readOnly?: boolean;
  height?: string;
  label?: string;
}) {
  const extensions = useMemo(() => {
    const ext = [python(), theme, EditorView.lineWrapping, EditorView.contentAttributes.of({ "aria-label": label })];
    if (blockPaste) {
      ext.push(
        EditorView.domEventHandlers({
          paste: (e) => {
            e.preventDefault();
            onBlockedPaste?.();
            return true;
          },
          drop: (e) => {
            e.preventDefault();
            return true;
          },
        }),
      );
    }
    return ext;
  }, [blockPaste, onBlockedPaste, label]);

  return (
    <div className="overflow-hidden rounded-md border border-rule">
      <CodeMirror
        value={value}
        height={height}
        extensions={extensions}
        onChange={onChange}
        readOnly={readOnly}
        basicSetup={{ foldGutter: false, highlightActiveLine: true, autocompletion: false, indentOnInput: true, tabSize: 4 }}
      />
    </div>
  );
}
