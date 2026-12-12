import React, { useContext, useState, useRef, useEffect, useCallback } from "react";
import { ArrowUp, Info, RotateCcw, ShieldCheck } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { AGENT_KEYS, AGENT_COLORS, COLORS } from "../../constants/theme";
import { AGENT_RESPONSES } from "../../data/mockData";
import { getGroqResponse } from "../../services/groqService";
import { analysisApi } from "../../services/apiService";
import AgentIcon from "../Common/AgentIcon";
import MarkdownText from "../Common/MarkdownText";

export default function ChatArea() {
  const {
    T,
    activeAgent,
    setActiveAgent,
    selSymptoms,
    setSelSymptoms,
    userData,
    backendOnline,
    ollamaAvailable,
  } = useContext(AppContext);

  const [messagesByAgent, setMessagesByAgent] = useState(() => ({
    symptom: [
      {
        role: "ai",
        agent: "symptom",
        text: `Hello! I'm your **${T.agents.symptom.name}** assistant. Share your symptoms or vitals questions and I will help organize next steps.`,
      },
    ],
  }));
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [typingAgent, setTypingAgent] = useState(null);
  const [taskStatus, setTaskStatus] = useState(null);

  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);

  const currentMessages = messagesByAgent[activeAgent] || [
    {
      role: "ai",
      agent: activeAgent,
      text: `Hello! I'm your **${T.agents[activeAgent].name}** specialist (${T.agents[activeAgent].role}). How can I assist you today?`,
    },
  ];

  const appendMessage = useCallback((agentKey, msg) => {
    setMessagesByAgent((prev) => {
      const existing = prev[agentKey] || [
        {
          role: "ai",
          agent: agentKey,
          text: `Hello! I'm your **${T.agents[agentKey].name}** specialist (${T.agents[agentKey].role}). How can I assist you today?`,
        },
      ];
      return { ...prev, [agentKey]: [...existing, msg] };
    });
  }, [T]);

  const runAnalysis = useCallback(
    async (userMsg, agentKey) => {
      setTyping(true);
      setTypingAgent(agentKey);
      setTaskStatus(null);

      const patientDbId = userData?.patientDbId || userData?.backendId;

      // Attempt local backend pipeline when online + patient ID + local model ready
      if (backendOnline && patientDbId && ollamaAvailable) {
        try {
          setTaskStatus("queued");
          const promptWithFocus = `[Specialist Focus: ${T.agents[agentKey]?.name || agentKey}] ${userMsg}`;
          const { task_id } = await analysisApi.submitSymptoms(patientDbId, promptWithFocus);
          setTaskStatus("processing");

          const finalTask = await analysisApi.pollUntilDone(task_id, {
            onProgress: (task) => setTaskStatus(task.status),
            intervalMs: 1500,
            ollamaTimeoutMs: 60000,
            maxMs: 180000,
          });

          setTaskStatus(null);

          if (finalTask.status === "completed" && finalTask.result) {
            const result = finalTask.result;
            const aiText = [
              result.analysis_text || "Analysis complete.",
              result.recommendations?.length
                ? `\n\n**Recommendations:**\n${result.recommendations.map((r) => `- ${r}`).join("\n")}`
                : "",
              result.risk_level
                ? `\n\n**Risk Level:** ${result.risk_level.toUpperCase()}`
                : "",
            ]
              .join("")
              .trim();

            appendMessage(agentKey, {
              role: "ai",
              agent: agentKey,
              source: "Local Privacy Model",
              text: aiText || "Analysis complete. Please consult your clinician for a detailed review.",
            });
            setTyping(false);
            setTypingAgent(null);
            return;
          }
        } catch (err) {
          console.warn("[ChatArea] Backend analysis failed, using fallback:", err.message);
          setTaskStatus(null);
        }
      }

      // Cloud fallback
      setTaskStatus("cloud_fallback");
      try {
        const aiResponse = await getGroqResponse(agentKey, userMsg, userData);
        appendMessage(agentKey, {
          role: "ai",
          agent: agentKey,
          source: "Cloud Assistant",
          text: aiResponse,
        });
      } catch {
        appendMessage(agentKey, {
          role: "ai",
          agent: agentKey,
          source: "Offline Guidance",
          text:
            AGENT_RESPONSES[agentKey]?.[0] ||
            "I'm unable to complete this request right now. Please try again or contact your clinician.",
        });
      } finally {
        setTyping(false);
        setTypingAgent(null);
        setTaskStatus(null);
      }
    },
    [backendOnline, ollamaAvailable, userData, T, appendMessage]
  );

  // Handle selected symptoms sent from Dashboard
  const handledSymptomsRef = useRef(false);
  useEffect(() => {
    if (selSymptoms.length > 0 && !handledSymptomsRef.current) {
      handledSymptomsRef.current = true;
      const sympText = selSymptoms.join(", ");
      const msgText = `I am experiencing: ${sympText}. Can you assess these symptoms?`;
      appendMessage("symptom", { role: "user", text: msgText });
      setSelSymptoms([]);
      runAnalysis(msgText, "symptom");
    }
  }, [selSymptoms, setSelSymptoms, appendMessage, runAnalysis]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentMessages.length, typing, activeAgent]);

  // Auto-grow textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  const sendMessage = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || typing) return;
    appendMessage(activeAgent, { role: "user", text: trimmed });
    setInput("");
    runAnalysis(trimmed, activeAgent);
  }, [input, typing, activeAgent, appendMessage, runAnalysis]);

  const clearCurrentChat = () => {
    setMessagesByAgent((prev) => ({
      ...prev,
      [activeAgent]: [
        {
          role: "ai",
          agent: activeAgent,
          text: `Started a fresh **${T.agents[activeAgent].name}** session. How can I help?`,
        },
      ],
    }));
  };

  const taskStatusLabel = {
    queued: "Queued for local review...",
    processing: "Analyzing via local privacy model...",
    cloud_fallback: "Generating guidance...",
  }[taskStatus];

  const engineBadgeText =
    backendOnline && ollamaAvailable
      ? "Local Privacy Model Ready"
      : backendOnline
      ? "Cloud Assistant Active"
      : "Offline Demo Mode";

  const activeColor = AGENT_COLORS[activeAgent];

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Specialist selector */}
      <div className="chat-agents-row" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {AGENT_KEYS.map((key) => {
          const ag = T.agents[key];
          const isA = activeAgent === key;
          const color = AGENT_COLORS[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveAgent(key)}
              style={{
                flexShrink: 0,
                padding: "7px 12px",
                borderRadius: 8,
                border: `1px solid ${isA ? color : "var(--border-default)"}`,
                background: isA ? `${color}12` : "var(--bg-surface)",
                color: isA ? color : "var(--text-secondary)",
                fontSize: 12.5,
                fontWeight: isA ? 600 : 500,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                cursor: "pointer",
              }}
            >
              <AgentIcon agentKey={key} size={14} color={isA ? color : "var(--text-muted)"} />
              <span>{ag.name}</span>
            </button>
          );
        })}

        <span
          className="badge"
          style={{
            marginLeft: "auto",
            background: backendOnline && ollamaAvailable ? "var(--success-bg)" : "var(--bg-surface)",
            color: backendOnline && ollamaAvailable ? "var(--success)" : "var(--text-secondary)",
            border: `1px solid ${
              backendOnline && ollamaAvailable ? "var(--success-border)" : "var(--border-default)"
            }`,
          }}
        >
          <ShieldCheck size={12} />
          {engineBadgeText}
        </span>
      </div>

      {/* Chat Panel */}
      <div
        className="card"
        style={{
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          height: "calc(100vh - 235px)",
          minHeight: 460,
        }}
      >
        {/* Chat Header */}
        <div
          style={{
            padding: "12px 18px",
            borderBottom: "1px solid var(--border-default)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "var(--bg-subtle)",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: `${activeColor}15`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <AgentIcon agentKey={activeAgent} size={18} color={activeColor} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
              {T.agents[activeAgent].name}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {T.agents[activeAgent].role}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={clearCurrentChat}
            style={{ padding: "6px 10px", fontSize: 12 }}
          >
            <RotateCcw size={13} />
            New Session
          </button>
        </div>

        {/* Messages */}
        <div
          className="chat-scroll-area"
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "18px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {currentMessages.map((msg, i) => {
            const isUser = msg.role === "user";
            const msgColor = AGENT_COLORS[msg.agent || activeAgent];
            return (
              <div
                key={i}
                className="msg-in"
                style={{
                  display: "flex",
                  justifyContent: isUser ? "flex-end" : "flex-start",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                {!isUser && (
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: `${msgColor}15`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <AgentIcon agentKey={msg.agent || activeAgent} size={15} color={msgColor} />
                  </div>
                )}

                <div
                  style={{
                    maxWidth: "78%",
                    padding: "11px 14px",
                    borderRadius: isUser ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
                    background: isUser ? COLORS.P : "var(--bg-subtle)",
                    color: isUser ? "#FFFFFF" : "var(--text-primary)",
                    fontSize: 13.5,
                    border: isUser ? "none" : "1px solid var(--border-default)",
                  }}
                >
                  {!isUser && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        color: msgColor,
                      }}
                    >
                      <span>{T.agents[msg.agent || activeAgent]?.name}</span>
                      {msg.source && (
                        <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>
                          · {msg.source}
                        </span>
                      )}
                    </div>
                  )}
                  {isUser ? (
                    <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{msg.text}</div>
                  ) : (
                    <MarkdownText text={msg.text} />
                  )}
                </div>
              </div>
            );
          })}

          {typing && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: `${AGENT_COLORS[typingAgent || activeAgent]}15`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AgentIcon
                  agentKey={typingAgent || activeAgent}
                  size={15}
                  color={AGENT_COLORS[typingAgent || activeAgent]}
                />
              </div>
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-default)",
                  display: "inline-flex",
                  gap: 6,
                  alignItems: "center",
                }}
              >
                {[0, 0.2, 0.4].map((d, j) => (
                  <span
                    key={j}
                    style={{
                      width: 6,
                      height: 6,
                      background: AGENT_COLORS[typingAgent || activeAgent],
                      borderRadius: "50%",
                      display: "inline-block",
                      animation: `dotPulse 1s ease-in-out ${d}s infinite`,
                    }}
                  />
                ))}
                {taskStatusLabel && (
                  <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 4 }}>
                    {taskStatusLabel}
                  </span>
                )}
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick prompts */}
        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--border-default)",
            background: "var(--bg-subtle)",
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          {T.quickReplies.map((q) => (
            <button
              key={q}
              type="button"
              className="chip-btn"
              onClick={() => setInput(q)}
              style={{ fontSize: 12, padding: "4px 10px" }}
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input */}
        <div
          style={{
            padding: "12px 16px",
            borderTop: "1px solid var(--border-default)",
            display: "flex",
            gap: 10,
            alignItems: "flex-end",
          }}
        >
          <textarea
            ref={textareaRef}
            className="field-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={T.agentChat}
            rows={1}
            style={{
              flex: 1,
              resize: "none",
              lineHeight: 1.45,
              maxHeight: 120,
              overflowY: "auto",
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={!input.trim() || typing}
            onClick={sendMessage}
            aria-label="Send message"
            style={{
              width: 40,
              height: 40,
              padding: 0,
              background: activeColor,
              flexShrink: 0,
            }}
          >
            <ArrowUp size={18} />
          </button>
        </div>

        {/* Clinical Disclaimer */}
        <div
          style={{
            padding: "6px 16px 8px",
            fontSize: 11,
            color: "var(--text-muted)",
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "var(--bg-subtle)",
            borderTop: "1px solid var(--border-default)",
          }}
        >
          <Info size={12} style={{ flexShrink: 0 }} />
          <span>
            Informational support only — does not replace professional medical judgment. Use Emergency SOS for urgent situations.
          </span>
        </div>
      </div>
    </div>
  );
}
