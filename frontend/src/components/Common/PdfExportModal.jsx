import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileDown, Printer } from "lucide-react";
import { exportsApi } from "../../services/apiService";
import Modal from "./Modal";

function save(href, filename) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/* Preview, download and print one server-generated PDF. The preview is the
 * very file that gets downloaded. */
function Preview({ request, onClose }) {
  const [state, setState] = useState({ status: "preparing" });
  const [attempt, setAttempt] = useState(0);
  const frameRef = useRef(null);
  const canEmbed = navigator.pdfViewerEnabled !== false;

  useEffect(() => {
    let active = true;
    let url = null;
    exportsApi
      .fetchPdf(request.path)
      .then(({ blob, filename }) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setState({ status: "ready", url, filename });
      })
      .catch((err) => active && setState({ status: "failed", error: err.message }));
    return () => {
      active = false;
      // Delay so a download or print that just started can still read the file.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 60_000);
    };
  }, [request.path, attempt]);

  const retry = () => {
    setState({ status: "preparing" });
    setAttempt((n) => n + 1);
  };

  const print = () => {
    try {
      frameRef.current.contentWindow.focus();
      frameRef.current.contentWindow.print();
    } catch {
      window.open(state.url, "_blank", "noopener");
    }
  };

  const ready = state.status === "ready";

  return (
    <Modal open onClose={onClose} title={request.title} subtitle={ready ? state.filename : "PDF export"} maxWidth={820}>
      {state.status === "preparing" && (
        <div role="status" style={{ textAlign: "center", padding: "56px 0" }}>
          <div className="spinner" style={{ margin: "0 auto 14px" }} />
          Generating PDF…
        </div>
      )}

      {state.status === "failed" && (
        <div role="alert" className="pdf-message error">
          <p>Export failed: {state.error}</p>
          <button type="button" className="btn btn-secondary" onClick={retry}>Try again</button>
        </div>
      )}

      {ready &&
        (canEmbed ? (
          <iframe ref={frameRef} className="pdf-frame" src={state.url} title={`Preview of ${state.filename}`} />
        ) : (
          <div role="status" className="pdf-message">
            Your PDF is ready. This browser cannot preview it here, so download it to read it.
          </div>
        ))}

      <div className="pdf-actions">
        {request.original && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => save(request.original.data, request.original.name)}
          >
            <FileDown size={14} /> Original file
          </button>
        )}
        {ready && canEmbed && (
          <button type="button" className="btn btn-secondary" onClick={print}>
            <Printer size={14} /> Print
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!ready}
          onClick={() => save(state.url, state.filename)}
        >
          <Download size={14} /> Download PDF
        </button>
      </div>
    </Modal>
  );
}

export default function PdfExportModal({ request, onClose }) {
  if (!request) return null;
  return createPortal(<Preview key={request.path} request={request} onClose={onClose} />, document.body);
}
