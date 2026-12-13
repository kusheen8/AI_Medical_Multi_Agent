import React, { useContext, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  FileText,
  HeartPulse,
  Mic,
  MicOff,
  Pill,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { analysisApi, vitalsApi } from "../../services/apiService";
import { getGroqResponse } from "../../services/groqService";
import {
  classifyVoiceIntent,
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
} from "../../services/voiceService";
import MarkdownText from "../Common/MarkdownText";

export default function VoiceAssistantView() {
  const {
    userData,
    backendOnline,
    ollamaAvailable,
    appointments,
    setShowSOS,
    setSosActivated,
    sendSOSAlert,
    setElderlyMode,
    notify,
    messagesByAgent,
    appendChatMessage,
    clearChatSession,
  } = useContext(AppContext);
  const navigate = useNavigate();

  const messages = useMemo(() => {
    const persisted = messagesByAgent?.voice || [];
    return [
      {
        clientId: "voice-greeting",
        role: "assistant",
        text: `Hello ${userData?.name?.split(" ")[0] || "there"}. I am your voice care assistant. Tap **Speak** to tell me how you feel, ask about your medicines, log vitals, or trigger an emergency alert.`,
      },
      ...persisted.map((m) => ({
        ...m,
        role: m.role === "user" ? "user" : "assistant",
      })),
    ];
  }, [messagesByAgent, userData?.name]);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [micError, setMicError] = useState("");

  const recognizerRef = useRef(null);
  const endRef = useRef(null);
  const micSupported = isSpeechRecognitionSupported();
  const patientId = userData?.patientDbId || userData?.backendId;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, processing, interimText]);

  useEffect(() => {
    return () => {
      recognizerRef.current?.abort?.();
      stopSpeaking();
    };
  }, []);

  const replyAndSpeak = useCallback(
    (text) => {
      appendChatMessage("voice", { role: "ai", text });
      speakText(text, {
        rate: 0.9,
        muted,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    },
    [muted, appendChatMessage]
  );

  const handleInstantSOS = useCallback(async () => {
    setSosActivated(true);
    setShowSOS(true);
    replyAndSpeak(
      "Emergency alert triggered immediately. Notifying your caregiver now."
    );
    await sendSOSAlert();
  }, [setSosActivated, setShowSOS, sendSOSAlert, replyAndSpeak]);

  const processUserQuery = useCallback(
    async (rawText) => {
      const text = String(rawText || "").trim();
      if (!text) return;

      appendChatMessage("voice", { role: "user", text });
      setProcessing(true);
      setStatusLabel("Understanding your request...");

      try {
        const intent = classifyVoiceIntent(text);

        if (intent.type === "sos") {
          setProcessing(false);
          setStatusLabel("");
          await handleInstantSOS();
          return;
        }

        if (intent.type === "exit_elderly_mode") {
          replyAndSpeak("Switching to the standard view now.");
          setElderlyMode(false);
          setProcessing(false);
          setStatusLabel("");
          return;
        }

        if (intent.type === "navigate") {
          replyAndSpeak(`Opening ${intent.label}.`);
          setProcessing(false);
          setStatusLabel("");
          navigate(intent.path);
          return;
        }

        if (intent.type === "log_vitals") {
          const v = intent.vitals;
          if (v.foundCount === 0) {
            replyAndSpeak(
              "Please tell me the numbers you want to log. For example, say: Log heart rate 76, blood pressure 128 over 82, SpO2 98."
            );
            return;
          }

          const payload = {
            heart_rate: v.heart_rate ?? 72,
            blood_pressure_sys: v.blood_pressure_sys ?? 120,
            blood_pressure_dia: v.blood_pressure_dia ?? 80,
            spo2: v.spo2 ?? 98,
            temperature: v.temperature ?? 98.6,
          };

          if (backendOnline && patientId) {
            setStatusLabel("Saving your vitals...");
            await vitalsApi.create({ patient_id: patientId, ...payload });
          }

          const parts = [];
          if (v.heart_rate !== null) parts.push(`heart rate ${v.heart_rate} beats per minute`);
          if (v.blood_pressure_sys !== null) {
            parts.push(`blood pressure ${v.blood_pressure_sys} over ${v.blood_pressure_dia}`);
          }
          if (v.spo2 !== null) parts.push(`oxygen saturation ${v.spo2} percent`);
          if (v.temperature !== null) parts.push(`temperature ${v.temperature} degrees`);

          replyAndSpeak(`Saved your vitals: ${parts.join(", ")}.`);
          notify("Vitals saved from voice input.", "success");
          return;
        }

        if (intent.type === "read_vitals") {
          if (backendOnline && patientId) {
            setStatusLabel("Fetching your latest vitals...");
            const res = await vitalsApi.listByPatient(patientId, 1, 1);
            const latest = res?.items?.[0];
            if (latest) {
              replyAndSpeak(
                `Your latest vitals are: heart rate ${latest.heart_rate} beats per minute, blood pressure ${latest.blood_pressure_sys} over ${latest.blood_pressure_dia}, oxygen saturation ${latest.spo2} percent, and temperature ${latest.temperature} degrees Fahrenheit.`
              );
              return;
            }
          }
          replyAndSpeak(
            "I could not find any saved vitals yet. You can say: Log heart rate 74, blood pressure 120 over 80."
          );
          return;
        }

        if (intent.type === "read_meds") {
          const meds = userData?.medications || [];
          if (meds.length > 0) {
            replyAndSpeak(`Your current medications on file are: ${meds.join(", ")}.`);
          } else {
            replyAndSpeak(
              "There are no medications listed in your profile yet. Ask your clinician or update your profile."
            );
          }
          return;
        }

        if (intent.type === "read_appointments") {
          if (appointments?.length > 0) {
            const next = appointments[0];
            replyAndSpeak(
              `Your next appointment is a ${next.type} visit with ${next.doctor} on ${next.date} at ${next.time}.`
            );
          } else {
            replyAndSpeak("You do not have any upcoming appointments scheduled.");
          }
          return;
        }

        if (intent.type === "summarize_history") {
          if (!backendOnline || !patientId) {
            replyAndSpeak(
              "Medical history summaries require an active backend connection and linked patient record."
            );
            return;
          }
          setStatusLabel("Summarizing your medical records...");
          const { task_id } = await analysisApi.submitHistory(patientId);
          const done = await analysisApi.pollUntilDone(task_id, {
            ollamaTimeoutMs: 120000,
            maxMs: 180000,
          });
          if (done.status === "completed" && done.result?.clinical_context) {
            replyAndSpeak(done.result.clinical_context);
          } else {
            replyAndSpeak(
              done.error || "I could not summarize your records right now."
            );
          }
          return;
        }

        // General symptom & health Q&A
        if (backendOnline && patientId && ollamaAvailable) {
          try {
            setStatusLabel("Analyzing locally with privacy protection...");
            const { task_id } = await analysisApi.submitSymptoms(patientId, text);
            const finalTask = await analysisApi.pollUntilDone(task_id, {
              ollamaTimeoutMs: 60000,
              maxMs: 180000,
            });
            if (finalTask.status === "completed" && finalTask.result) {
              const r = finalTask.result;
              const summary = [
                r.analysis_text || "Analysis complete.",
                r.recommendations?.length
                  ? `Recommended steps: ${r.recommendations.join(". ")}`
                  : "",
              ]
                .filter(Boolean)
                .join(" ");
              replyAndSpeak(summary);
              return;
            }
          } catch (err) {
            console.warn("[VoiceAssistant] Local model fallback:", err.message);
          }
        }

        setStatusLabel("Preparing response...");
        const cloudReply = await getGroqResponse("symptom", text, userData);
        replyAndSpeak(cloudReply);
      } catch (err) {
        replyAndSpeak(`I ran into an issue: ${err.message || "Please try again."}`);
      } finally {
        setProcessing(false);
        setStatusLabel("");
      }
    },
    [
      handleInstantSOS,
      appendChatMessage,
      replyAndSpeak,
      setElderlyMode,
      navigate,
      backendOnline,
      patientId,
      notify,
      userData,
      appointments,
      ollamaAvailable,
    ]
  );

  const toggleListening = () => {
    if (listening) {
      recognizerRef.current?.stop?.();
      setListening(false);
      return;
    }

    if (!micSupported) {
      setMicError("Voice recognition is not supported in this browser. Type your request below.");
      return;
    }

    stopSpeaking();
    setMicError("");
    setInterimText("");

    const recognizer = createSpeechRecognizer({
      onInterim: (txt) => setInterimText(txt),
      onResult: (finalTxt) => {
        setInterimText("");
        setListening(false);
        processUserQuery(finalTxt);
      },
      onError: (msg) => {
        setMicError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        setInterimText("");
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      try {
        recognizer.start();
        setListening(true);
      } catch {
        setMicError("Could not start microphone. Please try again or type below.");
        setListening(false);
      }
    }
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim() || processing) return;
    const msg = textInput.trim();
    setTextInput("");
    processUserQuery(msg);
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === "assistant");

  const quickActions = [
    {
      label: "Check how I'm feeling",
      Icon: HeartPulse,
      action: () => processUserQuery("I have a mild headache and feel tired today."),
    },
    {
      label: "Read my latest vitals",
      Icon: Activity,
      action: () => processUserQuery("Read my latest vitals"),
    },
    {
      label: "Read my medications",
      Icon: Pill,
      action: () => processUserQuery("What are my medications?"),
    },
    {
      label: "Show my medical records",
      Icon: FileText,
      action: () => processUserQuery("Show my medical records"),
    },
  ];

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Top Voice Control Card */}
      <section className="card" style={{ padding: 24, textAlign: "center" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.P, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
          Voice Care Companion · {userData?.name}
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
          {listening
            ? "Listening... speak clearly"
            : processing
            ? statusLabel || "Working on your request..."
            : "Tap Speak and tell me how I can help"}
        </h2>
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
          Ask about symptoms, hear your vitals or medications, log readings by voice, or say &ldquo;Emergency SOS&rdquo; (or use Emergency SOS in the top bar).
        </p>

        {/* Primary Speak / Stop Button */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 16 }}>
          <button
            type="button"
            onClick={toggleListening}
            disabled={processing}
            aria-label={listening ? "Stop listening" : "Tap to speak"}
            style={{
              width: 112,
              height: 112,
              borderRadius: "50%",
              border: listening ? "4px solid #FCA5A5" : `4px solid ${COLORS.PL}`,
              background: listening ? "var(--danger)" : COLORS.P,
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              cursor: processing ? "wait" : "pointer",
              boxShadow: listening
                ? "0 0 0 10px rgba(200, 35, 51, 0.14)"
                : "var(--shadow-md)",
              transition: "all 0.2s ease",
            }}
          >
            {listening ? <Square size={28} /> : <Mic size={30} />}
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              {listening ? "Stop" : "Speak"}
            </span>
          </button>
        </div>

        {/* Live Interim Caption */}
        {interimText && (
          <div
            style={{
              background: "var(--brand-soft)",
              border: "1px solid var(--brand-border)",
              color: COLORS.P,
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 13.5,
              fontWeight: 500,
              marginBottom: 12,
              display: "inline-block",
            }}
          >
            &ldquo;{interimText}&rdquo;
          </div>
        )}

        {micError && (
          <div
            role="alert"
            style={{
              background: "var(--warning-bg)",
              border: "1px solid var(--warning-border)",
              color: "var(--warning)",
              borderRadius: 8,
              padding: "9px 12px",
              fontSize: 12.5,
              marginBottom: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <MicOff size={15} />
            <span>{micError}</span>
          </div>
        )}

        {/* Audio Playback Bar */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!lastAssistantMsg}
            onClick={() =>
              lastAssistantMsg &&
              speakText(lastAssistantMsg.text, {
                rate: 0.9,
                muted: false,
                onStart: () => setSpeaking(true),
                onEnd: () => setSpeaking(false),
              })
            }
          >
            <RotateCcw size={14} />
            Replay Reply
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            aria-pressed={muted}
            onClick={() => {
              if (speaking) {
                stopSpeaking();
                setSpeaking(false);
              }
              setMuted((m) => !m);
            }}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            {muted ? "Unmute Voice" : speaking ? "Mute & Stop" : "Voice On (0.9x)"}
          </button>
        </div>
      </section>

      {/* Quick Spoken Action Prompts */}
      <section aria-label="Quick voice prompts" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
        {quickActions.map((item) => {
          const Icon = item.Icon;
          return (
            <button
              key={item.label}
              type="button"
              className="interactive-card"
              disabled={processing}
              onClick={item.action}
              style={{
                padding: "13px 14px",
                textAlign: "left",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: COLORS.PL,
                  color: COLORS.P,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={16} />
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Conversation Transcript + Type Fallback */}
      <section className="card" style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid var(--border-default)",
            background: "var(--bg-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
            Conversation Transcript
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {backendOnline && ollamaAvailable ? "Local Privacy Model" : "Cloud / Demo"}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => clearChatSession("voice")}
              style={{ padding: "4px 8px", fontSize: 12 }}
            >
              <RotateCcw size={12} />
              New Session
            </button>
          </div>
        </div>

        <div
          style={{
            maxHeight: 300,
            overflowY: "auto",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            return (
              <div
                key={m.clientId || m.id || idx}
                className="msg-in"
                style={{
                  display: "flex",
                  justifyContent: isUser ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    maxWidth: "82%",
                    padding: "10px 14px",
                    borderRadius: 10,
                    background: isUser ? COLORS.P : "var(--bg-subtle)",
                    color: isUser ? "#FFFFFF" : "var(--text-primary)",
                    border: isUser ? "none" : "1px solid var(--border-default)",
                    fontSize: 13.5,
                  }}
                >
                  {isUser ? m.text : <MarkdownText text={m.text} />}
                </div>
              </div>
            );
          })}
          {processing && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13 }}>
              <span className="spinner spinner-sm" />
              <span>{statusLabel || "Processing..."}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleTextSubmit}
          style={{
            padding: "12px 16px",
            borderTop: "1px solid var(--border-default)",
            display: "flex",
            gap: 10,
          }}
        >
          <input
            aria-label="Type a question or voice command"
            className="field-input"
            style={{ minWidth: 0 }}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Or type here (e.g., 'Log heart rate 76, BP 126 over 80', 'Read my vitals')..."
          />
          <button
            type="submit"
            disabled={!textInput.trim() || processing}
            className="btn btn-primary"
            style={{ padding: "0 16px", flexShrink: 0 }}
          >
            <Send size={15} />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
