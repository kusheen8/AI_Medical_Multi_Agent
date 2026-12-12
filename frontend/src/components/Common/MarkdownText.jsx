import React from "react";

function renderInline(text, keyPrefix) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={key} style={{ fontWeight: 600 }}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={key}
          className="mono"
          style={{
            background: "rgba(17, 31, 25, 0.07)",
            padding: "1px 5px",
            borderRadius: 4,
            fontSize: "0.9em",
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return <em key={key}>{token.slice(1, -1)}</em>;
    }
    return <React.Fragment key={key}>{token}</React.Fragment>;
  });
}

export default function MarkdownText({ text }) {
  if (!text) return null;

  const lines = String(text).split(/\r?\n/);
  const blocks = [];
  let listItems = [];
  let listOrdered = false;

  const flushList = (key) => {
    if (!listItems.length) return;
    const Tag = listOrdered ? "ol" : "ul";
    blocks.push(
      <Tag key={`list-${key}`} style={{ paddingLeft: 18, margin: "6px 0", display: "flex", flexDirection: "column", gap: 4 }}>
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item, `li-${key}-${idx}`)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numMatch = line.match(/^\d+\.\s+(.*)$/);

    if (bulletMatch) {
      if (listItems.length && listOrdered) flushList(idx);
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    if (numMatch) {
      if (listItems.length && !listOrdered) flushList(idx);
      listOrdered = true;
      listItems.push(numMatch[1]);
      return;
    }

    flushList(idx);

    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <div key={`h-${idx}`} style={{ fontWeight: 700, marginTop: idx > 0 ? 8 : 0, marginBottom: 4 }}>
          {renderInline(headingMatch[1], `h-${idx}`)}
        </div>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} style={{ margin: idx > 0 ? "6px 0 0" : 0 }}>
          {renderInline(line, `p-${idx}`)}
        </p>
      );
    }
  });

  flushList("end");

  return <div style={{ lineHeight: 1.55 }}>{blocks}</div>;
}
