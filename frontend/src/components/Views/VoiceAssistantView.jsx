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
import IntelligenceCore from "../Graphics/IntelligenceCore";
import { AppContext } from "../../context/AppContextDef";
import { LANGS } from "../../constants/i18n";
import { COLORS } from "../../constants/theme";
import { analysisApi, vitalsApi } from "../../services/apiService";
import { getGroqResponse, translateText } from "../../services/groqService";
import {
  classifyVoiceIntent,
  createSpeechRecognizer,
  detectIndicLanguage,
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
    lang = "en",
    setLang,
    T,
  } = useContext(AppContext);
  const navigate = useNavigate();
  const vt = T?.voice || LANGS.en.t.voice;

  const messages = useMemo(() => {
    const persisted = messagesByAgent?.voice || [];
    const firstName = userData?.name?.split(" ")[0] || vt.greetingFallbackName;
    return [
      {
        clientId: "voice-greeting",
        role: "assistant",
        text: `${vt.greetingPrefix} ${firstName}. ${vt.greetingBody}`,
      },
      ...persisted.map((m) => ({
        ...m,
        role: m.role === "user" ? "user" : "assistant",
      })),
    ];
  }, [messagesByAgent, userData?.name, vt]);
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
    (text, speechLang = lang) => {
      appendChatMessage("voice", { role: "ai", text });
      speakText(text, {
        lang: speechLang,
        rate: 0.9,
        muted,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    },
    [lang, muted, appendChatMessage]
  );

  const handleInstantSOS = useCallback(async () => {
    setSosActivated(true);
    setShowSOS(true);
    replyAndSpeak(vt.sosTriggered);
    await sendSOSAlert();
  }, [setSosActivated, setShowSOS, sendSOSAlert, replyAndSpeak, vt]);

  const processUserQuery = useCallback(
    async (rawText) => {
      const text = String(rawText || "").trim();
      if (!text) return;

      appendChatMessage("voice", { role: "user", text });
      setProcessing(true);
      setStatusLabel(vt.understanding);

      try {
        const intent = classifyVoiceIntent(text);

        if (intent.type === "sos") {
          setProcessing(false);
          setStatusLabel("");
          await handleInstantSOS();
          return;
        }

        if (intent.type === "exit_elderly_mode") {
          replyAndSpeak(vt.switchingStandard);
          setElderlyMode(false);
          setProcessing(false);
          setStatusLabel("");
          return;
        }

        if (intent.type === "navigate") {
          const localizedLabel = vt.navLabels?.[intent.labelKey] || intent.label;
          replyAndSpeak(`${vt.openingPage} ${localizedLabel}.`);
          setProcessing(false);
          setStatusLabel("");
          navigate(intent.path);
          return;
        }

        if (intent.type === "log_vitals") {
          const v = intent.vitals;
          if (v.foundCount === 0) {
            replyAndSpeak(vt.askVitalsNumbers);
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
            setStatusLabel(vt.savingVitals);
            await vitalsApi.create({ patient_id: patientId, ...payload });
          }

          const parts = [];
          if (v.heart_rate !== null) parts.push(`${vt.hrLabel} ${v.heart_rate} ${vt.hrUnit}`);
          if (v.blood_pressure_sys !== null) {
            parts.push(`${vt.bpLabel} ${v.blood_pressure_sys} ${vt.bpConnector} ${v.blood_pressure_dia}`);
          }
          if (v.spo2 !== null) parts.push(`${vt.spo2Label} ${v.spo2} ${vt.spo2Unit}`);
          if (v.temperature !== null) parts.push(`${vt.tempLabel} ${v.temperature} ${vt.tempUnit}`);

          replyAndSpeak(`${vt.savedVitalsPrefix} ${parts.join(", ")}.`);
          notify(vt.vitalsToast, "success");
          return;
        }

        if (intent.type === "read_vitals") {
          if (backendOnline && patientId) {
            setStatusLabel(vt.fetchingVitals);
            const res = await vitalsApi.listByPatient(patientId, 1, 1);
            const latest = res?.items?.[0];
            if (latest) {
              replyAndSpeak(
                `${vt.latestVitalsPrefix} ${vt.hrLabel} ${latest.heart_rate} ${vt.hrUnit}, ${vt.bpLabel} ${latest.blood_pressure_sys} ${vt.bpConnector} ${latest.blood_pressure_dia}, ${vt.spo2Label} ${latest.spo2} ${vt.spo2Unit}, ${vt.tempLabel} ${latest.temperature} ${vt.tempUnit}.`
              );
              return;
            }
          }
          replyAndSpeak(vt.noVitalsFound);
          return;
        }

        if (intent.type === "read_meds") {
          const meds = userData?.medications || [];
          if (meds.length > 0) {
            replyAndSpeak(`${vt.medsPrefix} ${meds.join(", ")}.`);
          } else {
            replyAndSpeak(vt.noMeds);
          }
          return;
        }

        if (intent.type === "read_appointments") {
          if (appointments?.length > 0) {
            const next = appointments[0];
            replyAndSpeak(
              vt.nextAppointment
                ? vt.nextAppointment(next.type, next.doctor, next.date, next.time)
                : `${next.type} — ${next.doctor}, ${next.date} ${next.time}.`
            );
          } else {
            replyAndSpeak(vt.noAppointments);
          }
          return;
        }

        if (intent.type === "summarize_history") {
          if (!backendOnline || !patientId) {
            replyAndSpeak(vt.historyRequiresBackend);
            return;
          }
          setStatusLabel(vt.summarizingHistory);
          const { task_id } = await analysisApi.submitHistory(patientId, null, lang);
          const done = await analysisApi.pollUntilDone(task_id, {
            ollamaTimeoutMs: 120000,
            maxMs: 180000,
          });
          if (done.status === "completed" && done.result?.clinical_context) {
            replyAndSpeak(done.result.clinical_context);
          } else {
            replyAndSpeak(done.error || vt.historyError);
          }
          return;
        }

        // General symptom & health Q&A (English internally; translate at boundary)
        const replyLang = detectIndicLanguage(text) || lang;
        const replyVt = (LANGS[replyLang] || LANGS.en).t.voice;

        if (backendOnline && patientId && ollamaAvailable) {
          try {
            setStatusLabel(replyVt.analyzingLocally);
            const { task_id } = await analysisApi.submitSymptoms(
              patientId,
              text,
              1,
              null,
              replyLang
            );
            const finalTask = await analysisApi.pollUntilDone(task_id, {
              ollamaTimeoutMs: 60000,
              maxMs: 180000,
            });
            if (finalTask.status === "completed" && finalTask.result) {
              const r = finalTask.result;
              const summary = [
                r.analysis_text || replyVt.analysisComplete,
                r.recommendations?.length
                  ? `${replyVt.recommendedSteps} ${r.recommendations.join(". ")}`
                  : "",
              ]
                .filter(Boolean)
                .join(" ");
              replyAndSpeak(summary, replyLang);
              return;
            }
          } catch (err) {
            console.warn("[VoiceAssistant] Local model fallback:", err.message);
          }
        }

        setStatusLabel(replyVt.preparingResponse);
        const englishQuery = detectIndicLanguage(text)
          ? await translateText(text, "en")
          : text;
        const englishReply = await getGroqResponse("symptom", englishQuery, userData);
        const localizedReply =
          replyLang === "en" ? englishReply : await translateText(englishReply, replyLang);
        replyAndSpeak(localizedReply, replyLang);
      } catch (err) {
        replyAndSpeak(`${vt.issuePrefix} ${err.message || vt.tryAgain}`);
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
      lang,
      vt,
    ]
  );

  const toggleListening = () => {
    if (listening) {
      recognizerRef.current?.stop?.();
      setListening(false);
      return;
    }

    if (!micSupported) {
      setMicError(vt.micUnsupported);
      return;
    }

    stopSpeaking();
    setMicError("");
    setInterimText("");

    const recognizer = createSpeechRecognizer({
      lang,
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
        setMicError(vt.micStartFailed);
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
      label: vt.quickFeelLabel,
      Icon: HeartPulse,
      action: () => processUserQuery(vt.quickFeelPrompt),
    },
    {
      label: vt.quickVitalsLabel,
      Icon: Activity,
      action: () => processUserQuery(vt.quickVitalsPrompt),
    },
    {
      label: vt.quickMedsLabel,
      Icon: Pill,
      action: () => processUserQuery(vt.quickMedsPrompt),
    },
    {
      label: vt.quickRecordsLabel,
      Icon: FileText,
      action: () => processUserQuery(vt.quickRecordsPrompt),
    },
  ];

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Top Voice Control Card */}
      <section className="card" style={{ padding: 24, textAlign: "center" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 10,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.P, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {vt.companionLabel} · {userData?.name}
          </div>
          {setLang && (
            <div
              role="group"
              aria-label={vt.languageLabel || "Language"}
              style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}
            >
              {Object.values(LANGS).map((l) => {
                const active = lang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLang(l.code)}
                    className={active ? "btn btn-primary" : "btn btn-secondary"}
                    style={{ padding: "4px 10px", fontSize: 12, minHeight: 28 }}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
          {listening
            ? vt.listening
            : processing
            ? statusLabel || vt.working
            : vt.tapToSpeakPrompt}
        </h2>
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
          {vt.subtitle}
        </p>

        {/* Primary Speak / Stop Button */}
        <div className="voice-orb">
          <IntelligenceCore density={150} energy={listening ? 3.5 : processing ? 2.2 : 0.8} />
          <button
            type="button"
            onClick={toggleListening}
            disabled={processing}
            aria-label={listening ? vt.stopListening : vt.tapToSpeak}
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
              {listening ? vt.stop : vt.speak}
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
                lang,
                rate: 0.9,
                muted: false,
                onStart: () => setSpeaking(true),
                onEnd: () => setSpeaking(false),
              })
            }
          >
            <RotateCcw size={14} />
            {vt.replayReply}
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
            {muted ? vt.unmuteVoice : speaking ? vt.muteAndStop : vt.voiceOn}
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
            {vt.transcriptTitle}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {backendOnline && ollamaAvailable ? vt.localModel : vt.cloudDemo}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => clearChatSession("voice")}
              style={{ padding: "4px 8px", fontSize: 12 }}
            >
              <RotateCcw size={12} />
              {vt.newSession}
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
            aria-label={vt.typePlaceholder}
            className="field-input"
            style={{ minWidth: 0 }}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={vt.typePlaceholder}
          />
          <button
            type="submit"
            disabled={!textInput.trim() || processing}
            className="btn btn-primary"
            style={{ padding: "0 16px", flexShrink: 0 }}
          >
            <Send size={15} />
            {vt.send}
          </button>
        </form>
      </section>
    </div>
  );
}
