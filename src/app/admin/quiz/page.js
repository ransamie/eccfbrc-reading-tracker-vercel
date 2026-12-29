"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Settings, 
  PlusCircle, 
  Trash2, 
  Trophy, 
  Save, 
  AlertCircle, 
  Lock, 
  LogOut, 
  Check, 
  Filter, 
  Users, 
  ArrowLeft, 
  Copy, 
  CheckCheck, 
  Share2, 
  Power, 
  Pencil, 
  X,
  FileText,
  Upload,
  Sparkles,
  HelpCircle,
  Clock,
  ListOrdered,
  Key,
  BookOpen,
  RefreshCw,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  Info,
  Eye,
  Layers,
  ChevronDown,
  Activity,
  Timer,
  RotateCcw
} from "lucide-react";
import { parseQuizQuestions } from "@/lib/quizParser";

const DEFAULT_EDITIONS = [
  "New Testament (3 chapters daily)",
  "Entire Bible Reading (4 chapters daily)"
];

function CustomDropdown({
  icon: Icon,
  value,
  options,
  onChange,
  isOpen,
  onToggle,
  onClose,
  accent = false,
  minWidth = "150px"
}) {
  const dropdownRef = React.useRef(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose]);

  const selectedOption = options.find(o => (typeof o === 'object' ? o.value === value : o === value));
  const selectedLabel = typeof selectedOption === 'object' ? selectedOption.label : (selectedOption || value);

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          padding: '0.42rem 0.75rem',
          backgroundColor: accent ? 'rgba(59, 130, 246, 0.12)' : 'var(--surface-secondary)',
          border: accent ? '1px solid rgba(59, 130, 246, 0.35)' : '1px solid var(--border)',
          borderRadius: '0.55rem',
          color: accent ? '#60A5FA' : 'var(--text-primary)',
          fontSize: '0.82rem',
          fontWeight: '700',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          outline: 'none',
          whiteSpace: 'nowrap'
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.backgroundColor = accent ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255, 255, 255, 0.08)';
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.backgroundColor = accent ? 'rgba(59, 130, 246, 0.12)' : 'var(--surface-secondary)';
        }}
      >
        {Icon && <Icon size={13} style={{ color: accent ? '#60A5FA' : 'var(--text-secondary)', flexShrink: 0 }} />}
        <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedLabel}
        </span>
        <ChevronDown 
          size={13} 
          style={{ 
            color: accent ? '#60A5FA' : 'var(--text-secondary)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
            flexShrink: 0
          }} 
        />
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 6px)',
          left: 0,
          zIndex: 100,
          minWidth: minWidth,
          maxWidth: '280px',
          maxHeight: '260px',
          overflowY: 'auto',
          backgroundColor: '#111827',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '0.75rem',
          boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.06)',
          backdropFilter: 'blur(16px)',
          padding: '0.35rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.2rem'
        }}>
          {options.map((opt) => {
            const optVal = typeof opt === 'object' ? opt.value : opt;
            const optLabel = typeof opt === 'object' ? opt.label : opt;
            const isSelected = optVal === value;

            return (
              <button
                key={optVal}
                type="button"
                onClick={() => {
                  onChange(optVal);
                  onClose();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '0.45rem',
                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.18)' : 'transparent',
                  color: isSelected ? '#60A5FA' : 'var(--text-primary)',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: isSelected ? '700' : '500',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.12s ease',
                  whiteSpace: 'nowrap'
                }}
                onMouseOver={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
                }}
                onMouseOut={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <span>{optLabel}</span>
                {isSelected && <Check size={13} style={{ color: '#60A5FA', flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminQuizPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(true);

  // Workspace Tabs: 'control' | 'builder' | 'ai' | 'activity'
  const [activeTab, setActiveTab] = useState("control");
  const [builderMode, setBuilderMode] = useState("single"); // 'single' | 'bulk'
  const [activityView, setActivityView] = useState("submissions"); // 'submissions' | 'logs'
  
  // Data States
  const [settings, setSettings] = useState({ 
    Active_Edition: "New Testament (3 chapters daily)",
    Active_Round: "Round 1", 
    Time_Limit_Minutes: "15", 
    Is_Quiz_Live: "FALSE" 
  });
  const [isQuizLive, setIsQuizLive] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [results, setResults] = useState([]);
  const [sessions, setSessions] = useState([]);
  
  // Reading Schedule & Round UI filters
  const [challengeEditions, setChallengeEditions] = useState({ live: "📖 September - December NT Edition", archives: [] });
  const [selectedEdition, setSelectedEdition] = useState("📖 September - December NT Edition");
  const [selectedBankRound, setSelectedBankRound] = useState("All");
  const [selectedActivityRound, setSelectedActivityRound] = useState("All");
  const [selectedLeaderboardEdition, setSelectedLeaderboardEdition] = useState("All");
  const [selectedRoundFilter, setSelectedRoundFilter] = useState("All");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState("All");
  const [selectedSessionStatusFilter, setSelectedSessionStatusFilter] = useState("All");
  const [selectedSessionRoundFilter, setSelectedSessionRoundFilter] = useState("All");
  const [selectedSessionTeamFilter, setSelectedSessionTeamFilter] = useState("All");
  const [selectedSessionEditionFilter, setSelectedSessionEditionFilter] = useState("All");
  const [resultSortBy, setResultSortBy] = useState("date");    // "score" | "date"
  const [resultSortOrder, setResultSortOrder] = useState("desc"); // "asc" | "desc"
  const [openDropdown, setOpenDropdown] = useState(null); // 'sort' | 'edition' | 'round' | 'team' | 'session_status' | 'session_edition' | 'session_round' | 'session_team' | null
  const [showCustomRoundInput, setShowCustomRoundInput] = useState(false);
  const [newRoundInputName, setNewRoundInputName] = useState("");
  const [customRoundsMap, setCustomRoundsMap] = useState({}); // { [editionName]: string[] }
  const [deletedRoundsMap, setDeletedRoundsMap] = useState({}); // { [editionName]: string[] }
  
  const [copiedLink, setCopiedLink] = useState(false);
  const [quizUrl, setQuizUrl] = useState("");

  // Toast
  const [toastMessage, setToastMessage] = useState("");
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  // Custom In-App Popup Modal Dialogs
  const [modalState, setModalState] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "danger", // 'danger' | 'warning' | 'info' | 'success'
    confirmText: "Confirm",
    cancelText: null,
    onConfirm: null
  });

  const showConfirm = ({ title = "Confirmation", message, type = "danger", confirmText = "Confirm", onConfirm }) => {
    setModalState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText: "Cancel",
      onConfirm
    });
  };

  const showAlert = ({ title = "Notice", message, type = "info", confirmText = "Got it" }) => {
    setModalState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText: null,
      onConfirm: () => setModalState(prev => ({ ...prev, isOpen: false, onConfirm: null }))
    });
  };

  const closeModal = () => {
    setModalState(prev => ({ ...prev, isOpen: false, onConfirm: null }));
  };

  // Edit / Create Single Form States
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [questionForm, setQuestionForm] = useState({
    edition: "New Testament (3 chapters daily)",
    round: "Round 1",
    question: "",
    option1: "",
    option2: "",
    option3: "",
    option4: "",
    correctAnswer: ""
  });
  const [saveStatus, setSaveStatus] = useState("");

  // Bulk Importer States
  const [bulkEdition, setBulkEdition] = useState("New Testament (3 chapters daily)");
  const [bulkText, setBulkText] = useState("");
  const [bulkRound, setBulkRound] = useState("Round 1");
  const [parsedBulk, setParsedBulk] = useState({ questions: [], errors: [], totalDetected: 0 });
  const [bulkImporting, setBulkImporting] = useState(false);

  // AI Generator States
  const [aiEdition, setAiEdition] = useState("New Testament (3 chapters daily)");
  const [aiRound, setAiRound] = useState("Round 7");
  const [aiScripture, setAiScripture] = useState("Colossians 3 - Hebrews 6");
  const [aiCount, setAiCount] = useState(10);
  const [aiDifficulty, setAiDifficulty] = useState("Balanced");
  const [aiCustomInstructions, setAiCustomInstructions] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGeneratedQuestions, setAiGeneratedQuestions] = useState([]);
  const [aiSaving, setAiSaving] = useState(false);
  const [savingApiKey, setSavingApiKey] = useState(false);
  const [showApiKeySetting, setShowApiKeySetting] = useState(false);

  // 1. Direct Load on Mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      setQuizUrl(`${window.location.origin}/quiz`);
      const savedAiKey = sessionStorage.getItem("admin_gemini_api_key") || "";
      if (savedAiKey) setAiApiKey(savedAiKey);

      // Verify Admin Session
      const sessionStr = localStorage.getItem("eccf_session");
      let isAdmin = false;
      if (sessionStr) {
        try {
          const sess = JSON.parse(sessionStr);
          if (sess.role === "admin") {
            isAdmin = true;
          }
        } catch (e) {}
      }

      if (!isAdmin) {
        router.replace("/");
        return;
      }
    }

    fetchWorkspaceData();
  }, []);

  const fetchWorkspaceData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quiz/admin");
      if (res.ok) {
        const data = await res.json();
        const loadedSettings = data.settings || { 
          Active_Edition: "New Testament (3 chapters daily)",
          Active_Round: "Round 1", 
          Time_Limit_Minutes: "15", 
          Is_Quiz_Live: "FALSE" 
        };
        setSettings(loadedSettings);
        setIsQuizLive(String(loadedSettings.Is_Quiz_Live).toUpperCase() === "TRUE");
        if (data.challengeEditions) {
          setChallengeEditions(data.challengeEditions);
        }
        const activeEd = loadedSettings.Active_Edition || data.challengeEditions?.live || "📖 September - December NT Edition";
        setSelectedEdition(activeEd);
        setBulkEdition(activeEd);
        setAiEdition(activeEd);

        if (loadedSettings.GEMINI_API_KEY) {
          setAiApiKey(loadedSettings.GEMINI_API_KEY);
        }
        setQuestions(data.questions || []);
        setResults(data.results || []);
        setSessions(data.sessions || []);
        setQuestionForm(prev => ({ 
          ...prev, 
          edition: activeEd,
          round: loadedSettings.Active_Round || "Round 1" 
        }));
        setBulkRound(loadedSettings.Active_Round || "Round 1");
        setAiRound(loadedSettings.Active_Round || "Round 7");
        setIsAuthenticated(true);
      }
    } catch (err) {
      console.error("Failed to connect to database:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeSpent = (seconds) => {
    if (seconds === undefined || seconds === null || isNaN(seconds) || seconds === "") return null;
    const s = Math.round(Number(seconds));
    const m = Math.floor(s / 60);
    const remS = s % 60;
    if (m === 0) return `${remS}s`;
    return `${m}m ${remS.toString().padStart(2, '0')}s`;
  };

  const handleExtendSession = async (item, extraMinutes = 5) => {
    const targetPhone = item.whatsApp || item.whatsapp || "";
    const targetRound = item.round || "";
    const candidateName = item.fullName || "Candidate";

    if (!targetPhone || !targetRound) {
      showAlert({ title: "Error", message: "Missing candidate phone number or round.", type: "danger" });
      return;
    }

    try {
      const res = await fetch("/api/quiz/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          action: "extendSession",
          whatsApp: targetPhone,
          round: targetRound,
          edition: item.edition || selectedEdition,
          extraMinutes
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`⏱️ Extended +${extraMinutes} mins for ${candidateName}!`);
        fetchWorkspaceData();
      } else {
        showAlert({
          title: "Extension Failed",
          message: data.error || "Failed to extend time for this candidate.",
          type: "danger"
        });
      }
    } catch (err) {
      showAlert({
        title: "Network Error",
        message: "Error extending time. Please check your connection.",
        type: "danger"
      });
    }
  };

  const handleLogout = () => {
    router.push("/");
  };

  // 2. Settings Updates (Active Edition, Active Round, Time Limit, Live Switch)
  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setSaveStatus("");

    try {
      const activeEd = settings.Active_Edition || "New Testament (3 chapters daily)";
      const res = await fetch("/api/quiz/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          action: "updateSettings",
          activeEdition: activeEd,
          activeRound: settings.Active_Round,
          timeLimitMinutes: settings.Time_Limit_Minutes,
          isQuizLive: isQuizLive
        })
      });

      if (res.ok) {
        setSettings(prev => ({
          ...prev,
          Is_Quiz_Live: isQuizLive ? "TRUE" : "FALSE"
        }));
        setSaveStatus(isQuizLive ? `LIVE! ${settings.Active_Round} (${activeEd}) is active.` : "Maintenance saved to database.");
        showToast(isQuizLive ? `🚀 Quiz is LIVE for ${settings.Active_Round} • ${activeEd}!` : "🔒 Quiz is in Maintenance mode.");
      } else {
        setSaveStatus("Failed to save settings.");
      }
    } catch (err) {
      setSaveStatus("Error connecting to server.");
    } finally {
      setLoading(false);
      setTimeout(() => setSaveStatus(""), 3500);
    }
  };

  // 3. Single Question Form (Add / Edit)
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!questionForm.correctAnswer) {
      showAlert({
        title: "Designate Correct Answer",
        message: "Please select which option (Option 1, 2, 3, or 4) is the correct answer by clicking its radio dot.",
        type: "warning"
      });
      setLoading(false);
      return;
    }

    try {
      if (editingQuestionId) {
        const res = await fetch("/api/quiz/admin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": pin
          },
          body: JSON.stringify({
            action: "updateQuestion",
            id: editingQuestionId,
            question: questionForm
          })
        });

        if (res.ok) {
          showToast("Question updated successfully!");
          setQuestions(prev => prev.map(q => q.id === editingQuestionId ? { ...questionForm, id: editingQuestionId } : q));
          handleCancelEdit();
        } else {
          showAlert({
            title: "Update Failed",
            message: "Failed to update question in Google Sheets database.",
            type: "danger"
          });
        }
      } else {
        const res = await fetch("/api/quiz/admin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": pin
          },
          body: JSON.stringify({
            action: "addQuestion",
            question: questionForm
          })
        });

        if (res.ok) {
          const data = await res.json();
          showToast(`Question added to ${questionForm.round} (${questionForm.edition})!`);
          setQuestions(prev => [{ ...questionForm, id: data.id }, ...prev]);
          setQuestionForm(prev => ({
            ...prev,
            question: "",
            option1: "",
            option2: "",
            option3: "",
            option4: "",
            correctAnswer: ""
          }));
        } else {
          showAlert({
            title: "Add Failed",
            message: "Failed to add question to Google Sheets database.",
            type: "danger"
          });
        }
      }
    } catch (err) {
      showAlert({
        title: "Save Error",
        message: "Failed to save question. Please check network connection.",
        type: "danger"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartEdit = (q) => {
    setEditingQuestionId(q.id);
    setQuestionForm({
      edition: q.edition || selectedEdition || "New Testament (3 chapters daily)",
      round: q.round || "Round 1",
      question: q.question || "",
      option1: q.option1 || "",
      option2: q.option2 || "",
      option3: q.option3 || "",
      option4: q.option4 || "",
      correctAnswer: q.correctAnswer || ""
    });
    setActiveTab("builder");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingQuestionId(null);
    setQuestionForm(prev => ({
      ...prev,
      edition: selectedEdition || "New Testament (3 chapters daily)",
      round: settings.Active_Round || "Round 1",
      question: "",
      option1: "",
      option2: "",
      option3: "",
      option4: "",
      correctAnswer: ""
    }));
  };

  const handleDeleteQuestion = (id) => {
    showConfirm({
      title: "Delete Question?",
      message: "Are you sure you want to delete this question? This action cannot be undone.",
      type: "danger",
      confirmText: "Delete Question",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/quiz/admin", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": pin
            },
            body: JSON.stringify({
              action: "deleteQuestion",
              id
            })
          });

          if (res.ok) {
            showToast("Question deleted successfully.");
            setQuestions(prev => prev.filter(q => q.id !== id));
            if (editingQuestionId === id) handleCancelEdit();
          } else {
            showAlert({
              title: "Delete Failed",
              message: "Failed to delete question from Google Sheets.",
              type: "danger"
            });
          }
        } catch (err) {
          showAlert({
            title: "Delete Error",
            message: "Error deleting question. Please check connection.",
            type: "danger"
          });
        }
      }
    });
  };

  // Clear all questions for a specific round in the active reading track
  const handleClearRoundQuestions = (roundToClear) => {
    const rName = roundToClear || (selectedBankRound !== "All" ? selectedBankRound : (settings.Active_Round || "Round 1"));
    if (!rName || rName === "All") return;
    const questionsInRound = editionQuestions.filter(q => q.round === rName);
    const count = questionsInRound.length;

    if (count === 0) {
      showAlert({
        title: "No Questions to Clear",
        message: `"${rName}" (${selectedEdition}) currently has no questions saved in the database.`,
        type: "info"
      });
      return;
    }

    showConfirm({
      title: `Clear Questions from ${rName}?`,
      message: `Are you sure you want to delete all ${count} question(s) from "${rName}" in "${selectedEdition}"? This action cannot be undone.`,
      type: "danger",
      confirmText: `Yes, Clear ${count} Question${count !== 1 ? 's' : ''}`,
      onConfirm: async () => {
        try {
          const res = await fetch("/api/quiz/admin", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": pin
            },
            body: JSON.stringify({
              action: "clearRoundQuestions",
              edition: selectedEdition,
              round: rName
            })
          });
          const data = await res.json();
          if (res.ok) {
            setQuestions(prev => prev.filter(q => {
              const qEd = (q.edition || "New Testament (3 chapters daily)").trim().toLowerCase();
              const curEd = selectedEdition.trim().toLowerCase();
              return !(qEd === curEd && q.round === rName);
            }));
            if (editingQuestionId) handleCancelEdit();
            showToast(`Cleared ${count} question(s) from ${rName}!`);
          } else {
            showAlert({
              title: "Clear Failed",
              message: data.error || "Failed to clear questions from Google Sheets.",
              type: "danger"
            });
          }
        } catch (err) {
          showAlert({
            title: "Clear Error",
            message: "Error connecting to server. Please check connection.",
            type: "danger"
          });
        }
      }
    });
  };

  // Completely delete a round from the active reading track
  const handleDeleteRound = (roundToDelete) => {
    const rName = roundToDelete || (selectedBankRound !== "All" ? selectedBankRound : (settings.Active_Round || "Round 1"));
    if (!rName || rName === "All") return;
    const questionsInRound = editionQuestions.filter(q => q.round === rName);
    const count = questionsInRound.length;

    showConfirm({
      title: `Delete Round "${rName}"?`,
      message: `Are you sure you want to delete "${rName}" from "${selectedEdition}"? ${count > 0 ? `All ${count} associated question(s) will also be deleted from Google Sheets.` : 'This round will be removed from the track.'}`,
      type: "danger",
      confirmText: `Yes, Delete Round`,
      onConfirm: async () => {
        try {
          const res = await fetch("/api/quiz/admin", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": pin
            },
            body: JSON.stringify({
              action: "deleteRound",
              edition: selectedEdition,
              round: rName
            })
          });
          const data = await res.json();
          if (res.ok) {
            // Remove from questions state
            setQuestions(prev => prev.filter(q => {
              const qEd = (q.edition || "New Testament (3 chapters daily)").trim().toLowerCase();
              const curEd = selectedEdition.trim().toLowerCase();
              return !(qEd === curEd && q.round === rName);
            }));

            // Track in deletedRoundsMap
            setDeletedRoundsMap(prev => {
              const existing = prev[selectedEdition] || [];
              return { ...prev, [selectedEdition]: [...existing, rName] };
            });

            // Remove from customRoundsMap
            setCustomRoundsMap(prev => {
              const existing = prev[selectedEdition] || [];
              return { ...prev, [selectedEdition]: existing.filter(r => r !== rName) };
            });

            if (selectedBankRound === rName) {
              setSelectedBankRound("All");
            }
            if (editingQuestionId) handleCancelEdit();
            showToast(`Deleted "${rName}" from ${selectedEdition}.`);
          } else {
            showAlert({
              title: "Delete Failed",
              message: data.error || "Failed to delete round from Google Sheets.",
              type: "danger"
            });
          }
        } catch (err) {
          showAlert({
            title: "Delete Error",
            message: "Error connecting to server. Please check connection.",
            type: "danger"
          });
        }
      }
    });
  };

  const handleDeleteSubmission = (sub) => {
    const candidateName = sub.fullName || "this candidate";
    const subRound = sub.round || "this round";
    const targetPhone = sub.whatsApp || sub.whatsapp || "";

    showConfirm({
      title: "Reset Submission & Allow Retake?",
      message: `Are you sure you want to delete the ${subRound} submission for ${candidateName}? This will permanently remove their score from the leaderboard and reset their active session so they can retake the quiz immediately.`,
      type: "danger",
      confirmText: "Yes, Reset & Allow Retake",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/quiz/admin", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": pin
            },
            body: JSON.stringify({
              action: "deleteSubmission",
              whatsApp: targetPhone,
              fullName: sub.fullName,
              round: sub.round,
              edition: sub.edition || selectedEdition,
              timestamp: sub.timestamp
            })
          });

          if (res.ok) {
            showToast(`Submission reset! ${candidateName} can now retake ${subRound}.`);
            setResults(prev => prev.filter(r => !(
              (targetPhone && (r.whatsApp === targetPhone || r.whatsapp === targetPhone)) ||
              (sub.fullName && r.fullName === sub.fullName)
            ) || r.round !== sub.round || (sub.timestamp && r.timestamp !== sub.timestamp)));
            fetchWorkspaceData();
          } else {
            const errData = await res.json().catch(() => ({}));
            showAlert({
              title: "Delete Failed",
              message: errData.error || "Failed to delete submission from database.",
              type: "danger"
            });
          }
        } catch (err) {
          showAlert({
            title: "Network Error",
            message: "Error deleting submission. Please check your connection.",
            type: "danger"
          });
        }
      }
    });
  };

  // 4. Bulk Importer Handlers
  const handleBulkTextChange = (text) => {
    setBulkText(text);
    if (!text.trim()) {
      setParsedBulk({ questions: [], errors: [], totalDetected: 0 });
      return;
    }
    const result = parseQuizQuestions(text, bulkRound);
    // Attach edition to parsed questions
    const questionsWithEdition = (result.questions || []).map(q => ({
      ...q,
      edition: bulkEdition
    }));
    setParsedBulk({ ...result, questions: questionsWithEdition });
  };

  const handleBulkRoundChange = (r) => {
    setBulkRound(r);
    if (bulkText.trim()) {
      const result = parseQuizQuestions(bulkText, r);
      const questionsWithEdition = (result.questions || []).map(q => ({
        ...q,
        edition: bulkEdition
      }));
      setParsedBulk({ ...result, questions: questionsWithEdition });
    }
  };

  const handleBulkEditionChange = (ed) => {
    setBulkEdition(ed);
    if (bulkText.trim()) {
      const result = parseQuizQuestions(bulkText, bulkRound);
      const questionsWithEdition = (result.questions || []).map(q => ({
        ...q,
        edition: ed
      }));
      setParsedBulk({ ...result, questions: questionsWithEdition });
    }
  };

  const handleExecuteBulkImport = async () => {
    if (parsedBulk.questions.length === 0) return;
    setBulkImporting(true);
    try {
      const formattedQuestions = parsedBulk.questions.map(q => ({
        ...q,
        edition: q.edition || bulkEdition
      }));

      const res = await fetch("/api/quiz/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          action: "bulkAddQuestions",
          questions: formattedQuestions
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to bulk import questions");
      
      showToast(`Successfully imported ${data.count} questions to ${bulkRound} (${bulkEdition})!`);
      setBulkText("");
      setParsedBulk({ questions: [], errors: [], totalDetected: 0 });
      fetchWorkspaceData();
      setSelectedEdition(bulkEdition);
      setSelectedBankRound(bulkRound);
      setActiveTab("builder");
    } catch (e) {
      showAlert({
        title: "Bulk Import Error",
        message: e.message || "Failed to import questions to database.",
        type: "danger"
      });
    } finally {
      setBulkImporting(false);
    }
  };

  // 5. AI Question Generator Handlers
  const handleTriggerAIGenerate = async (e, targetEdition, targetRound) => {
    if (e) e.preventDefault();
    if (!aiScripture.trim()) {
      showAlert({
        title: "Scripture Range Required",
        message: "Please specify the scripture range for this round (e.g. Colossians 3 - Hebrews 6).",
        type: "warning"
      });
      return;
    }

    const effectiveEdition = targetEdition || selectedEdition || aiEdition || "New Testament (3 chapters daily)";
    const effectiveRound = targetRound || (selectedBankRound !== "All" ? selectedBankRound : (settings.Active_Round || aiRound || "Round 1"));

    setAiGenerating(true);
    setAiGeneratedQuestions([]);

    try {
      const res = await fetch("/api/quiz/ai-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          round: effectiveRound,
          edition: effectiveEdition,
          scripture: aiScripture,
          questionCount: aiCount,
          difficulty: aiDifficulty,
          customInstructions: aiCustomInstructions,
          apiKey: aiApiKey
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate questions with AI.");
      }

      // Tag all generated questions with target AI edition and target round explicitly
      const taggedQuestions = (data.questions || []).map(q => ({
        ...q,
        edition: effectiveEdition,
        round: effectiveRound
      }));

      setAiGeneratedQuestions(taggedQuestions);
      setAiEdition(effectiveEdition);
      setAiRound(effectiveRound);
      showToast(`Generated ${taggedQuestions.length} questions for ${effectiveRound} (${effectiveEdition}) from ${aiScripture}!`);
      
      if (aiApiKey) {
        setSettings(prev => ({ ...prev, GEMINI_API_KEY: aiApiKey }));
        sessionStorage.setItem("admin_gemini_api_key", aiApiKey);
      }
    } catch (err) {
      showAlert({
        title: "AI Generation Error",
        message: err.message || "AI Generation error. Please check your internet or Gemini API key.",
        type: "danger"
      });
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSaveApiKeyToDatabase = async () => {
    if (!aiApiKey.trim()) {
      showAlert({
        title: "API Key Required",
        message: "Please enter your Google Gemini API Key before saving.",
        type: "warning"
      });
      return;
    }

    setSavingApiKey(true);
    try {
      const res = await fetch("/api/quiz/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          action: "saveGeminiApiKey",
          apiKey: aiApiKey.trim()
        })
      });

      if (res.ok) {
        showToast("Gemini API Key saved to database across all devices!");
        setSettings(prev => ({ ...prev, GEMINI_API_KEY: aiApiKey.trim() }));
        sessionStorage.setItem("admin_gemini_api_key", aiApiKey.trim());
      } else {
        showAlert({
          title: "Save Failed",
          message: "Failed to save API key to Google Sheets database.",
          type: "danger"
        });
      }
    } catch (err) {
      showAlert({
        title: "Save Error",
        message: "Network error saving API key to database.",
        type: "danger"
      });
    } finally {
      setSavingApiKey(false);
    }
  };

  const handleUpdateAIQuestionField = (idx, field, value) => {
    setAiGeneratedQuestions(prev => prev.map((q, i) => {
      if (i === idx) {
        return { ...q, [field]: value };
      }
      return q;
    }));
  };

  const handleSelectAICorrectAnswer = (idx, answerText) => {
    setAiGeneratedQuestions(prev => prev.map((q, i) => {
      if (i === idx) {
        return { ...q, correctAnswer: answerText };
      }
      return q;
    }));
  };

  const handleRemoveAIQuestion = (idx) => {
    setAiGeneratedQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAIGeneratedToBank = async (targetEdition, targetRound) => {
    if (aiGeneratedQuestions.length === 0) return;
    setAiSaving(true);
    try {
      const effectiveEdition = targetEdition || selectedEdition || aiEdition || "New Testament (3 chapters daily)";
      const effectiveRound = targetRound || (selectedBankRound !== "All" ? selectedBankRound : (settings.Active_Round || aiRound || "Round 1"));

      const taggedQuestions = aiGeneratedQuestions.map(q => ({
        ...q,
        edition: targetEdition || q.edition || effectiveEdition,
        round: targetRound || q.round || effectiveRound
      }));

      const res = await fetch("/api/quiz/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": pin
        },
        body: JSON.stringify({
          action: "bulkAddQuestions",
          questions: taggedQuestions,
          edition: effectiveEdition
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save AI questions to bank.");

      showToast(`Saved ${data.count} AI generated questions to ${effectiveRound} (${effectiveEdition})!`);
      setAiGeneratedQuestions([]);
      await fetchWorkspaceData();
      setSelectedEdition(effectiveEdition);
      setSelectedBankRound(effectiveRound);
      setActiveTab("builder");
    } catch (e) {
      showAlert({
        title: "Save Failed",
        message: e.message || "Failed to save AI questions to database.",
        type: "danger"
      });
    } finally {
      setAiSaving(false);
    }
  };

  const sampleQABlock = `1. Who led the children of Israel across the Red Sea?
A. Aaron
B. Moses
C. Joshua
D. Caleb
Answer: B

2. How many days and nights did rain fall during Noah's flood?
A. 30 days
B. 50 days
C. 40 days
D. 70 days
Answer: C

3. Which apostle was known as the 'beloved disciple'?
*A. John
B. Peter
C. James
D. Andrew`;

  const sampleTableBlock = `Who was the first king of Israel?\tDavid\tSaul\tSolomon\tSamuel\tSaul
Where was Jesus born?\tNazareth\tJerusalem\tBethlehem\tJericho\tBethlehem`;

  // 6. Copy Link Handler
  const handleCopyLink = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(quizUrl);
      setCopiedLink(true);
      showToast("Quiz Link copied to clipboard!");
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Filtered Questions and Leaderboard calculations
  const availableEditions = Array.from(new Set([
    challengeEditions?.live,
    settings.Active_Edition,
    ...DEFAULT_EDITIONS
  ])).filter(Boolean);

  // Active Reading Track (Root container)
  const currentTrack = selectedEdition || settings.Active_Edition || challengeEditions?.live || "📖 September - December NT Edition";
  const isCurrentTrackLive = (settings.Active_Edition || challengeEditions?.live || "").trim().toLowerCase() === currentTrack.trim().toLowerCase() && isQuizLive;

  // Questions scoped to active reading track
  const editionQuestions = questions.filter(q => {
    const qEd = (q.edition || "").trim().toLowerCase();
    const curEd = currentTrack.trim().toLowerCase();
    if (qEd === curEd) return true;
    if ((!qEd || qEd === "new testament (3 chapters daily)") && (curEd.includes("nt") || curEd.includes("new testament"))) return true;
    return false;
  });

  // Get planned rounds count for a reading track
  const getEditionPlannedRounds = (editionName) => {
    const key = `Total_Rounds_${editionName}`;
    if (settings[key]) {
      const parsed = parseInt(settings[key], 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    if (settings.Total_Rounds) {
      const parsed = parseInt(settings.Total_Rounds, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    const lower = String(editionName || "").toLowerCase();
    if (lower.includes("new testament")) return 9;
    if (lower.includes("entire bible")) return 30;
    return 9;
  };

  // Helper to extract missing rounds and suggest next logical rounds
  const getLowestMissingRound = (roundsList) => {
    const existingNums = new Set(
      roundsList
        .map(r => {
          const match = String(r).match(/round\s*(\d+)/i);
          return match ? parseInt(match[1], 10) : null;
        })
        .filter(n => n !== null && !isNaN(n))
    );

    for (let i = 1; i <= 100; i++) {
      if (!existingNums.has(i)) {
        return `Round ${i}`;
      }
    }
    return `Round ${roundsList.length + 1}`;
  };

  const getRoundSuggestions = (roundsList) => {
    const existingNums = new Set(
      roundsList
        .map(r => {
          const match = String(r).match(/round\s*(\d+)/i);
          return match ? parseInt(match[1], 10) : null;
        })
        .filter(n => n !== null && !isNaN(n))
    );

    const suggestions = [];
    for (let i = 1; i <= 100; i++) {
      if (!existingNums.has(i)) {
        suggestions.push(`Round ${i}`);
        break;
      }
    }

    const maxNum = existingNums.size > 0 ? Math.max(...Array.from(existingNums)) : 0;
    const nextMax = `Round ${maxNum + 1}`;
    if (!suggestions.includes(nextMax)) {
      suggestions.push(nextMax);
    }

    return suggestions;
  };

  const handleAddNewRound = (rawName) => {
    const trimmed = (rawName || "").trim();
    if (!trimmed) return;

    // Standardize casing if it's like "round 1" -> "Round 1"
    const roundName = trimmed.toLowerCase().startsWith("round ")
      ? `Round ${trimmed.slice(6).trim()}`
      : trimmed;

    // Add to custom rounds map for this edition
    setCustomRoundsMap(prev => {
      const existing = prev[currentTrack] || [];
      if (!existing.includes(roundName)) {
        return { ...prev, [currentTrack]: [...existing, roundName] };
      }
      return prev;
    });

    // Remove from deleted rounds if re-added
    setDeletedRoundsMap(prev => {
      const existing = prev[currentTrack] || [];
      return { ...prev, [currentTrack]: existing.filter(r => r !== roundName) };
    });

    setSelectedBankRound(roundName);
    setQuestionForm(prev => ({ ...prev, round: roundName, edition: currentTrack }));
    setBulkRound(roundName);
    setBulkEdition(currentTrack);
    setAiRound(roundName);
    setAiEdition(currentTrack);
    if (editingQuestionId) handleCancelEdit();
    setShowCustomRoundInput(false);
    setNewRoundInputName("");
    showToast(`Switched to "${roundName}" (${currentTrack}). Add your questions below!`);
  };

  // Planned rounds for current edition
  const plannedRoundsCount = getEditionPlannedRounds(currentTrack);
  const plannedRoundsList = Array.from({ length: plannedRoundsCount }, (_, i) => `Round ${i + 1}`);

  // Unique rounds inside currently selected edition / track
  const editionCustomRounds = customRoundsMap[currentTrack] || [];
  const editionDeletedRounds = deletedRoundsMap[currentTrack] || [];

  const rawRoundsInEdition = [
    ...plannedRoundsList,
    ...editionQuestions.map(q => q.round),
    (settings.Active_Edition === currentTrack && settings.Active_Round) ? settings.Active_Round : null,
    (selectedBankRound && selectedBankRound !== "All") ? selectedBankRound : null,
    ...editionCustomRounds
  ]
    .filter(Boolean)
    .filter(r => !editionDeletedRounds.includes(r));

  const uniqueRoundsInEdition = Array.from(new Set(rawRoundsInEdition)).sort((a, b) => {
    const numA = parseInt(String(a).replace(/\D/g, "") || "-1", 10);
    const numB = parseInt(String(b).replace(/\D/g, "") || "-1", 10);
    if (numA !== -1 && numB !== -1 && numA !== numB) return numA - numB;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  });

  const configuredRoundsCount = uniqueRoundsInEdition.filter(r => editionQuestions.some(q => q.round === r)).length;

  // Unique rounds across the entire system
  const allUniqueRounds = Array.from(new Set([
    ...questions.map(q => q.round).filter(Boolean),
    ...uniqueRoundsInEdition
  ])).sort((a, b) => {
    const numA = parseInt(String(a).replace(/\D/g, "") || "-1", 10);
    const numB = parseInt(String(b).replace(/\D/g, "") || "-1", 10);
    if (numA !== -1 && numB !== -1 && numA !== numB) return numA - numB;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  });

  // Results scoped to currently selected reading track
  const trackResults = results.filter(r => {
    const rEd = r.edition || "New Testament (3 chapters daily)";
    return rEd.trim().toLowerCase() === currentTrack.trim().toLowerCase();
  });

  const uniqueTeams = Array.from(new Set(trackResults.map(r => r.team).filter(Boolean))).sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return String(a).localeCompare(String(b));
  });

  // Effective round filter for Submissions (syncing selectedActivityRound with selectedRoundFilter)
  const effectiveSubmissionsRound = selectedActivityRound !== "All" ? selectedActivityRound : selectedRoundFilter;

  // Submissions sorted with independent Date, Score, and Time Taken sorting
  const sortedResults = trackResults
    .filter(r => effectiveSubmissionsRound === "All" || String(r.round || "").trim().toLowerCase() === String(effectiveSubmissionsRound).trim().toLowerCase())
    .filter(r => selectedTeamFilter === "All" || r.team === selectedTeamFilter)
    .sort((a, b) => {
      if (resultSortBy === "date") {
        const ta = new Date(a.timestamp || 0).getTime();
        const tb = new Date(b.timestamp || 0).getTime();
        return resultSortOrder === "desc" ? tb - ta : ta - tb;
      }
      if (resultSortBy === "time") {
        const ta = (a.timeSpentSeconds !== null && a.timeSpentSeconds !== undefined && !isNaN(a.timeSpentSeconds)) ? Number(a.timeSpentSeconds) : 999999;
        const tb = (b.timeSpentSeconds !== null && b.timeSpentSeconds !== undefined && !isNaN(b.timeSpentSeconds)) ? Number(b.timeSpentSeconds) : 999999;
        return resultSortOrder === "desc" ? tb - ta : ta - tb;
      }
      // Score (rank) sort
      if (a.score !== b.score) {
        return resultSortOrder === "desc" ? b.score - a.score : a.score - b.score;
      }
      // Tie-break: faster time ranks higher, then earlier submission
      const timeA = (a.timeSpentSeconds !== null && a.timeSpentSeconds !== undefined) ? Number(a.timeSpentSeconds) : 999999;
      const timeB = (b.timeSpentSeconds !== null && b.timeSpentSeconds !== undefined) ? Number(b.timeSpentSeconds) : 999999;
      if (timeA !== timeB) return timeA - timeB;
      return new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime();
    });

  const isPhoneMatch = (p1, p2) => {
    if (!p1 || !p2) return false;
    const s1 = String(p1).replace(/\D/g, "").replace(/^0+/, "");
    const s2 = String(p2).replace(/\D/g, "").replace(/^0+/, "");
    if (!s1 || !s2) return false;
    if (s1 === s2) return true;
    if (s1.endsWith(s2) || s2.endsWith(s1)) return true;
    const last10A = s1.length >= 10 ? s1.slice(-10) : s1;
    const last10B = s2.length >= 10 ? s2.slice(-10) : s2;
    if (last10A.length >= 8 && last10A === last10B) return true;
    return false;
  };

  // Sessions scoped to currently selected reading track
  const rawTrackSessions = sessions.filter(s => {
    const sEd = s.edition || "New Testament (3 chapters daily)";
    return sEd.trim().toLowerCase() === currentTrack.trim().toLowerCase();
  });

  // Pair track submissions with session records, and synthesize any missing session
  const sortedSubmissionsForPairing = [...trackResults].sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
  const sortedSessionsForPairing = [...rawTrackSessions].sort((a, b) => (a.startTimestamp || 0) - (b.startTimestamp || 0));

  const usedSessionIndices = new Set();
  const enrichedSessions = [];

  // 1. Every submission represents a candidate attempt that was started and completed
  for (const r of sortedSubmissionsForPairing) {
    const rRound = String(r.round || "").trim().toLowerCase();

    // Look for matching session in the same round that hasn't been claimed yet
    let matchedSessionIdx = -1;
    for (let i = 0; i < sortedSessionsForPairing.length; i++) {
      if (usedSessionIndices.has(i)) continue;
      const s = sortedSessionsForPairing[i];
      const sRound = String(s.round || "").trim().toLowerCase();
      if (sRound === rRound && isPhoneMatch(r.whatsApp || r.whatsapp, s.whatsApp || s.whatsapp)) {
        matchedSessionIdx = i;
        break;
      }
    }

    const matchedSession = matchedSessionIdx !== -1 ? sortedSessionsForPairing[matchedSessionIdx] : null;
    if (matchedSessionIdx !== -1) {
      usedSessionIndices.add(matchedSessionIdx);
    }

    const startTimestamp = matchedSession?.startTimestamp || (r.timestamp ? new Date(r.timestamp).getTime() - ((r.timeSpentSeconds || 600) * 1000) : Date.now());
    let timeSpentSeconds = r.timeSpentSeconds !== null && r.timeSpentSeconds !== undefined ? r.timeSpentSeconds : null;
    if ((timeSpentSeconds === null || timeSpentSeconds === undefined) && r.timestamp && startTimestamp) {
      const subMs = new Date(r.timestamp).getTime() - startTimestamp;
      if (subMs > 0 && subMs < 86400000) timeSpentSeconds = Math.round(subMs / 1000);
    }

    enrichedSessions.push({
      ...(matchedSession || {}),
      fullName: (matchedSession?.fullName && matchedSession.fullName !== "Candidate" ? matchedSession.fullName : r.fullName) || "Candidate",
      whatsApp: r.whatsApp || r.whatsapp || matchedSession?.whatsApp || "",
      team: (matchedSession?.team && matchedSession.team !== "Unassigned" ? matchedSession.team : r.team) || "Unassigned",
      edition: r.edition || matchedSession?.edition || currentTrack,
      round: r.round || matchedSession?.round || "",
      startTimestamp,
      absoluteDeadline: matchedSession?.absoluteDeadline || (startTimestamp + 15 * 60 * 1000),
      status: "completed",
      statusLabel: "Completed",
      isCompleted: true,
      isActive: false,
      isExpired: false,
      timeRemainingStr: "",
      matchingResult: r,
      timeSpentSeconds,
      formattedTimeSpent: formatTimeSpent(timeSpentSeconds)
    });
  }

  // 2. Add remaining sessions that were never submitted (active or expired candidates)
  // Deduplicate rapid unsubmitted reloads by candidate phone + round
  const seenUnsubmittedKeys = new Set();
  const now = Date.now();
  for (let i = sortedSessionsForPairing.length - 1; i >= 0; i--) {
    if (usedSessionIndices.has(i)) continue;
    const s = sortedSessionsForPairing[i];
    const phone = String(s.whatsApp || s.whatsapp || "").replace(/\D/g, "").slice(-10);
    const round = String(s.round || "").trim().toLowerCase();
    const key = `${phone}_${round}`;
    if (phone && seenUnsubmittedKeys.has(key)) continue;
    if (phone) seenUnsubmittedKeys.add(key);

    const deadline = Number(s.absoluteDeadline) || (s.startTimestamp + 15 * 60 * 1000);
    const isExpired = now >= deadline;
    const isActive = now < deadline;

    let timeRemainingStr = "";
    if (isActive) {
      const diffMs = Math.max(0, deadline - now);
      const remM = Math.floor(diffMs / 60000);
      const remS = Math.floor((diffMs % 60000) / 1000);
      timeRemainingStr = `${remM}m ${remS.toString().padStart(2, '0')}s left`;
    }

    enrichedSessions.push({
      ...s,
      fullName: s.fullName || "Candidate",
      team: s.team || "Unassigned",
      edition: s.edition || currentTrack,
      round: s.round || "",
      startTimestamp: s.startTimestamp || now,
      status: isActive ? "active" : "expired",
      statusLabel: isActive ? "In Progress" : "Time Expired",
      isCompleted: false,
      isActive,
      isExpired,
      timeRemainingStr,
      matchingResult: null,
      timeSpentSeconds: null,
      formattedTimeSpent: ""
    });
  }

  const uniqueSessionTeams = Array.from(new Set([
    ...uniqueTeams,
    ...enrichedSessions.map(s => s.team).filter(Boolean)
  ])).sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return String(a).localeCompare(String(b));
  });

  // Effective round filter for Sessions (syncing selectedActivityRound with selectedSessionRoundFilter)
  const effectiveSessionsRound = selectedActivityRound !== "All" ? selectedActivityRound : selectedSessionRoundFilter;

  // Scoped to current round and team (for overview metric cards)
  const roundTeamSessions = enrichedSessions
    .filter(s => effectiveSessionsRound === "All" || String(s.round || "").trim().toLowerCase() === String(effectiveSessionsRound).trim().toLowerCase())
    .filter(s => selectedTeamFilter === "All" || s.team === selectedTeamFilter);

  // Filtered sessions for Live Sessions table (applying status filter)
  const filteredSessions = roundTeamSessions
    .filter(s => selectedSessionStatusFilter === "All" || s.status === selectedSessionStatusFilter)
    .sort((a, b) => (b.startTimestamp || 0) - (a.startTimestamp || 0));

  const totalStartedCount = roundTeamSessions.length;
  const activeSessionsCount = roundTeamSessions.filter(s => s.status === 'active').length;
  const completedSessionsCount = sortedResults.length;
  const expiredSessionsCount = roundTeamSessions.filter(s => s.status === 'expired').length;

  const uniqueCandidatesStartedCount = new Set(
    roundTeamSessions
      .map(s => String(s.whatsApp || s.whatsapp || "").replace(/\D/g, "").slice(-10))
      .filter(Boolean)
  ).size;

  const uniqueCompletedCount = new Set(
    sortedResults
      .map(r => String(r.whatsApp || r.whatsapp || "").replace(/\D/g, "").slice(-10))
      .filter(Boolean)
  ).size;

  // Group submissions by candidate phone + round to detect multiple attempts
  const submissionsByCandidateRound = new Map();
  for (const r of sortedResults) {
    const phone = String(r.whatsApp || r.whatsapp || "").replace(/\D/g, "").slice(-10);
    const identifier = phone || String(r.fullName || "unknown").trim().toLowerCase();
    const round = String(r.round || "").trim().toLowerCase();
    const key = `${identifier}_${round}`;
    if (!submissionsByCandidateRound.has(key)) {
      submissionsByCandidateRound.set(key, []);
    }
    submissionsByCandidateRound.get(key).push(r);
  }
  for (const list of submissionsByCandidateRound.values()) {
    list.sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
  }

  const toggleSort = (col) => {
    if (resultSortBy === col) {
      setResultSortOrder(o => o === "desc" ? "asc" : "desc");
    } else {
      setResultSortBy(col);
      setResultSortOrder(col === "time" ? "asc" : "desc");
    }
  };

  // --- ADMIN WORKSPACE ---
  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--background)',
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-sans)',
      paddingBottom: '5rem'
    }}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: '2rem',
          right: '2rem',
          backgroundColor: '#10B981',
          color: '#fff',
          padding: '0.75rem 1.25rem',
          borderRadius: '0.6rem',
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          zIndex: 100,
          fontWeight: 600,
          fontSize: '0.9rem'
        }}>
          <Check size={18} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Custom In-App Popup Modal Dialog */}
      {modalState.isOpen && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)'
          }}
          onClick={closeModal}
        >
          <div 
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: '#111827',
              borderRadius: '1.25rem',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              padding: '1.75rem',
              color: 'var(--text-primary)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close X button */}
            <button 
              onClick={closeModal}
              aria-label="Close dialog"
              style={{
                position: 'absolute',
                top: '1.25rem',
                right: '1.25rem',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '0.35rem',
                borderRadius: '0.375rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)'; }}
              onMouseOut={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.backgroundColor = 'transparent'; }}
            >
              <X size={18} />
            </button>

            {/* Icon, Title and Message */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{
                width: '46px',
                height: '46px',
                borderRadius: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                backgroundColor: modalState.type === 'danger' 
                  ? 'rgba(239, 68, 68, 0.15)' 
                  : modalState.type === 'warning'
                  ? 'rgba(245, 158, 11, 0.15)'
                  : modalState.type === 'success'
                  ? 'rgba(16, 185, 129, 0.15)'
                  : 'rgba(59, 130, 246, 0.15)',
                border: `1px solid ${
                  modalState.type === 'danger' 
                    ? 'rgba(239, 68, 68, 0.35)' 
                    : modalState.type === 'warning'
                    ? 'rgba(245, 158, 11, 0.35)'
                    : modalState.type === 'success'
                    ? 'rgba(16, 185, 129, 0.35)'
                    : 'rgba(59, 130, 246, 0.35)'
                }`
              }}>
                {modalState.type === 'danger' && <Trash2 size={22} color="#EF4444" />}
                {modalState.type === 'warning' && <AlertTriangle size={22} color="#F59E0B" />}
                {modalState.type === 'success' && <CheckCircle2 size={22} color="#10B981" />}
                {modalState.type === 'info' && <Info size={22} color="#3B82F6" />}
              </div>

              <div style={{ flex: 1, paddingRight: '1rem' }}>
                <h3 style={{ margin: '0 0 0.35rem 0', fontSize: '1.15rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                  {modalState.title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                  {modalState.message}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              {modalState.cancelText && (
                <button
                  onClick={closeModal}
                  style={{
                    padding: '0.65rem 1.25rem',
                    backgroundColor: 'transparent',
                    border: '1px solid var(--border)',
                    borderRadius: '0.5rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)'; }}
                  onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                >
                  {modalState.cancelText}
                </button>
              )}

              <button
                onClick={() => {
                  const fn = modalState.onConfirm;
                  closeModal();
                  if (fn) fn();
                }}
                style={{
                  padding: '0.65rem 1.4rem',
                  background: modalState.type === 'danger'
                    ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                    : modalState.type === 'warning'
                    ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)'
                    : modalState.type === 'success'
                    ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                    : 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '0.5rem',
                  fontSize: '0.9rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: modalState.type === 'danger'
                    ? '0 4px 15px rgba(239, 68, 68, 0.35)'
                    : '0 4px 15px rgba(59, 130, 246, 0.35)',
                  transition: 'all 0.2s ease'
                }}
                onMouseOver={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
                onMouseOut={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
              >
                {modalState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      {/* Header */}
      <header style={{
        backgroundColor: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        marginTop: '0.75rem',
        padding: '1rem 1.5rem',
        minHeight: '72px',
        position: 'sticky',
        top: 0,
        zIndex: 40
      }}>
        <div className="quiz-header-wrap" style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <img
              src="/eccfbrclogo_square.png"
              alt="ECCF Logo"
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '8px',
                backgroundColor: '#000',
                objectFit: 'cover',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                flexShrink: 0
              }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.35rem', fontWeight: '800', margin: 0, lineHeight: '1.2' }}>Quiz Control Center</h2>
                <span style={{
                  fontSize: '0.73rem',
                  fontWeight: '700',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.45rem',
                  backgroundColor: 'rgba(59, 130, 246, 0.12)',
                  border: '1px solid rgba(59, 130, 246, 0.28)',
                  color: '#60A5FA',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}>
                  <BookOpen size={12} />
                  <span>{selectedEdition.replace(/^[📖📜📚\s]+/, '')}</span>
                  {isCurrentTrackLive && (
                    <span style={{
                      fontSize: '0.68rem',
                      color: '#34D399',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      marginLeft: '0.2rem'
                    }}>
                      <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#10B981' }}></span>
                      Live
                    </span>
                  )}
                </span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Super Admin Workspace</span>
            </div>
          </div>

          <div className="quiz-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <a 
              href={`/quiz/preview?round=${encodeURIComponent(settings.Active_Round || 'Round 1')}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                color: '#34D399',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                borderRadius: '999px',
                fontSize: '0.85rem',
                fontWeight: '700',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 10px rgba(16, 185, 129, 0.2)'
              }}
              onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.25)'; }}
              onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.15)'; }}
            >
              <Eye size={15} /> Preview
            </a>

            <a
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.95rem',
                backgroundColor: 'rgba(59, 130, 246, 0.12)',
                border: '1px solid rgba(59, 130, 246, 0.35)',
                borderRadius: '999px',
                color: '#60A5FA',
                fontSize: '0.85rem',
                fontWeight: '700',
                textDecoration: 'none',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.22)'; }}
              onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.12)'; }}
            >
              <ArrowLeft size={15} /> Back to Dashboard
            </a>
          </div>

        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: '1400px', margin: '1.5rem auto 0 auto', padding: '0 1rem' }}>
        
        {/* Tab Buttons (Responsive, Clean Pill Bar) */}
        <div className="quiz-tab-bar" style={{
          display: 'flex',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '0.35rem',
          borderRadius: '999px',
          marginBottom: '1.5rem',
          gap: '0.35rem'
        }}>
          {[
            { id: 'control', label: 'Settings & Launch', icon: Settings },
            { id: 'builder', label: editingQuestionId ? 'Editing Question' : `Question Builder (${editionQuestions.length})`, icon: editingQuestionId ? Pencil : PlusCircle },
            { id: 'activity', label: `Activity & Submissions (${enrichedSessions.length})`, icon: Trophy }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="quiz-tab-btn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.6rem 1.1rem',
                  backgroundColor: isActive ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  borderRadius: '999px',
                  color: isActive ? '#fff' : 'var(--text-secondary)',
                  fontSize: '0.86rem',
                  fontWeight: isActive ? '700' : '500',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: isActive ? '0 2px 10px rgba(37, 99, 235, 0.35)' : 'none',
                  flex: '1 0 auto',
                  whiteSpace: 'nowrap',
                  textAlign: 'center'
                }}
              >
                <Icon size={15} style={{ color: isActive ? '#fff' : 'inherit', flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: SETTINGS & LAUNCH (Clean 2-Column Responsive Layout) */}
        {activeTab === 'control' && (() => {
          const serverIsLive = String(settings.Is_Quiz_Live).toUpperCase() === "TRUE";
          const hasLiveStatusChanged = isQuizLive !== serverIsLive;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Row 1: Status & Participant Link (2-Column Grid) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '1.25rem' }}>
                
                {/* Card 1: Live Status & Instant Toggle */}
                <div style={{
                  backgroundColor: 'var(--surface)',
                  borderRadius: '1.15rem',
                  border: `1px solid ${serverIsLive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.08)'}`,
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.12)',
                  position: 'relative'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Power size={17} color={isQuizLive ? "#10B981" : "#F59E0B"} />
                        <h3 style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                          Server Status
                        </h3>
                      </div>

                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: serverIsLive ? '#34D399' : '#FCD34D'
                      }}>
                        <span style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: serverIsLive ? '#10B981' : '#F59E0B',
                          boxShadow: serverIsLive ? '0 0 8px #10B981' : '0 0 8px #F59E0B'
                        }}></span>
                        {serverIsLive ? "LIVE & OPEN" : "IN MAINTENANCE"}
                      </span>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      {serverIsLive
                        ? "Quiz is currently live. Participants can start and submit their official score."
                        : "Quiz access is blocked. Visitors will see the Coming Soon holding screen."}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      Target Mode: <strong style={{ color: isQuizLive ? '#34D399' : '#FCD34D' }}>{isQuizLive ? "LIVE" : "MAINTENANCE"}</strong>
                    </span>

                    <button
                      type="button"
                      onClick={() => setIsQuizLive(!isQuizLive)}
                      style={{
                        padding: '0.45rem 0.95rem',
                        borderRadius: '0.5rem',
                        backgroundColor: isQuizLive ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.14)',
                        color: isQuizLive ? '#F87171' : '#34D399',
                        border: `1px solid ${isQuizLive ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                        fontSize: '0.82rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap'
                      }}
                      onMouseOver={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
                      onMouseOut={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
                    >
                      {isQuizLive ? "Switch to Maintenance" : "Switch to Live"}
                    </button>
                  </div>
                </div>

                {/* Card 2: Shareable Participant Quiz Link */}
                <div style={{
                  backgroundColor: 'var(--surface)',
                  borderRadius: '0.85rem',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.12)'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Share2 size={16} style={{ color: 'var(--accent)' }} />
                        <h3 style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                          Participant Quiz Link
                        </h3>
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Direct Access</span>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      Share this direct link in your group chat or with candidates to take the quiz.
                    </p>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    backgroundColor: 'var(--surface-secondary)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.55rem',
                    padding: '0.35rem 0.45rem 0.35rem 0.65rem'
                  }}>
                    <input
                      type="text"
                      readOnly
                      value={quizUrl}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        backgroundColor: 'transparent',
                        border: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                        outline: 'none',
                        fontFamily: 'monospace'
                      }}
                    />

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.45rem 0.85rem',
                        backgroundColor: copiedLink ? 'var(--success)' : 'var(--accent)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '0.45rem',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {copiedLink ? <CheckCheck size={14} /> : <Copy size={14} />}
                      <span>{copiedLink ? "Copied!" : "Copy"}</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Row 2: Quiz Configuration Form */}
              <div style={{
                backgroundColor: 'var(--surface)',
                borderRadius: '0.85rem',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1.5rem',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.12)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <Settings size={18} style={{ color: 'var(--accent)' }} />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '800', margin: 0 }}>Quiz Configuration Parameters</h3>
                </div>

                <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  
                  {/* 2-Column Parameter Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    
                    {/* Active Reading Schedule */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                        Active Reading Schedule / Edition
                      </label>
                      <select
                        value={settings.Active_Edition || "New Testament (3 chapters daily)"}
                        onChange={(e) => setSettings(prev => ({ ...prev, Active_Edition: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '0.75rem 0.9rem',
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border)',
                          borderRadius: '0.55rem',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                          outline: 'none',
                          boxSizing: 'border-box',
                          cursor: 'pointer'
                        }}
                      >
                        {availableEditions.map(ed => (
                          <option key={ed} value={ed}>{ed}</option>
                        ))}
                      </select>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.35rem', display: 'block' }}>
                        The reading track assigned to candidate quiz sessions.
                      </span>
                    </div>

                    {/* Active Round Tag */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <label style={{ fontSize: '0.84rem', fontWeight: '700', color: 'var(--text-primary)' }}>
                          Active Round Tag
                        </label>
                        {uniqueRoundsInEdition.length > 0 && (
                          <span style={{ fontSize: '0.74rem', color: 'var(--accent-hover)', fontWeight: 600 }}>
                            {uniqueRoundsInEdition.length} saved round{uniqueRoundsInEdition.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <input
                          type="text"
                          value={settings.Active_Round}
                          onChange={(e) => setSettings(prev => ({ ...prev, Active_Round: e.target.value }))}
                          placeholder="e.g. Round 7"
                          required
                          style={{
                            flex: 1,
                            padding: '0.75rem 0.9rem',
                            backgroundColor: 'var(--surface-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: '0.55rem',
                            color: 'var(--text-primary)',
                            fontSize: '0.9rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />

                        {uniqueRoundsInEdition.length > 0 && (
                          <select
                            onChange={(e) => {
                              if (e.target.value) setSettings(prev => ({ ...prev, Active_Round: e.target.value }));
                            }}
                            value={settings.Active_Round}
                            style={{
                              padding: '0.75rem 0.75rem',
                              backgroundColor: 'var(--surface-secondary)',
                              border: '1px solid var(--border)',
                              borderRadius: '0.55rem',
                              color: 'var(--text-secondary)',
                              fontSize: '0.82rem',
                              outline: 'none',
                              cursor: 'pointer',
                              maxWidth: '130px'
                            }}
                            title="Quick select existing round"
                          >
                            <option value="" disabled>Saved...</option>
                            {uniqueRoundsInEdition.map(r => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        )}
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.35rem', display: 'block' }}>
                        Candidates will receive questions configured for this round.
                      </span>
                    </div>

                    {/* Time Limit */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                        Time Limit (Minutes)
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          min="1"
                          max="180"
                          value={settings.Time_Limit_Minutes}
                          onChange={(e) => setSettings(prev => ({ ...prev, Time_Limit_Minutes: e.target.value }))}
                          required
                          style={{
                            width: '100%',
                            padding: '0.75rem 0.9rem 0.75rem 2.2rem',
                            backgroundColor: 'var(--surface-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: '0.55rem',
                            color: 'var(--text-primary)',
                            fontSize: '0.9rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                        <Clock size={15} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.35rem', display: 'block' }}>
                        Countdown timer per session before auto-submission.
                      </span>
                    </div>

                    {/* Planned Total Rounds */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                        Total Planned Rounds in Track
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={settings.Total_Rounds || getEditionPlannedRounds(settings.Active_Edition || selectedEdition)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSettings(prev => ({ 
                              ...prev, 
                              Total_Rounds: val,
                              [`Total_Rounds_${settings.Active_Edition || selectedEdition}`]: val
                            }));
                          }}
                          required
                          style={{
                            width: '100%',
                            padding: '0.75rem 0.9rem 0.75rem 2.2rem',
                            backgroundColor: 'var(--surface-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: '0.55rem',
                            color: 'var(--text-primary)',
                            fontSize: '0.9rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                        <Layers size={15} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.35rem', display: 'block' }}>
                        Expected rounds for this reading challenge (e.g. 9 for New Testament).
                      </span>
                    </div>

                    {/* Target Summary Line */}
                    <div style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: '0.55rem',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      gap: '0.25rem'
                    }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Target Summary
                      </span>
                      <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {settings.Active_Round || 'Round 1'} • {isQuizLive ? '🟢 LIVE ACCESS' : '🟡 MAINTENANCE'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        {settings.Active_Edition || 'New Testament (3 chapters daily)'}
                      </span>
                    </div>

                  </div>

                  {/* Save Status Banner */}
                  {saveStatus && (
                    <div style={{
                      padding: '0.65rem 0.9rem',
                      borderRadius: '0.5rem',
                      backgroundColor: saveStatus.includes('Live') || saveStatus.includes('saved') ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                      color: saveStatus.includes('Live') || saveStatus.includes('saved') ? '#34D399' : '#F87171',
                      border: `1px solid ${saveStatus.includes('Live') || saveStatus.includes('saved') ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                      fontSize: '0.85rem',
                      fontWeight: '700'
                    }}>
                      {saveStatus}
                    </div>
                  )}

                  {/* Save Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      padding: '0.85rem 1.5rem',
                      background: hasLiveStatusChanged 
                        ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)' 
                        : 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '0.6rem',
                      fontSize: '0.92rem',
                      fontWeight: '800',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: hasLiveStatusChanged 
                        ? '0 4px 18px rgba(16, 185, 129, 0.4)' 
                        : '0 4px 15px rgba(37, 99, 235, 0.3)',
                      transition: 'all 0.2s ease',
                      opacity: loading ? 0.7 : 1,
                      marginTop: '0.25rem'
                    }}
                    onMouseOver={(e) => { if (!loading) e.currentTarget.style.transform = 'translateY(-1px)'; }}
                    onMouseOut={(e) => { if (!loading) e.currentTarget.style.transform = 'translateY(0)'; }}
                  >
                    <Save size={17} />
                    <span>
                      {loading 
                        ? "Saving Settings to Database..." 
                        : (hasLiveStatusChanged 
                            ? `Save & Apply ${isQuizLive ? 'LIVE' : 'MAINTENANCE'} Mode` 
                            : "Save Configuration Settings")}
                    </span>
                  </button>

                </form>
              </div>

            </div>
          );
        })()}

        {/* TAB 2: QUESTION BUILDER (Single Edit / Create + Persistent Round Question Bank) */}
        {activeTab === 'builder' && (() => {
          const activeTargetRound = editingQuestionId 
            ? questionForm.round 
            : (selectedBankRound !== "All" ? selectedBankRound : (settings.Active_Round || (uniqueRoundsInEdition[0] || "Round 1")));
          
          const isCurrentlyActiveLive = (settings.Active_Round === activeTargetRound && (settings.Active_Edition || "New Testament (3 chapters daily)") === selectedEdition);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1400px', margin: '0 auto' }}>
              
              {/* TOP ROUND SWITCHER BAR */}
              <div style={{
                backgroundColor: 'var(--surface)',
                borderRadius: '1.15rem',
                border: '1px solid var(--border)',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 8px 25px rgba(0, 0, 0, 0.18)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Layers size={18} style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Step 1: Pick a Round
                    </span>
                    <span style={{
                      fontSize: '0.75rem',
                      padding: '0.15rem 0.6rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(37, 99, 235, 0.15)',
                      border: '1px solid rgba(37, 99, 235, 0.35)',
                      color: '#60A5FA',
                      fontWeight: 700
                    }}>
                      {configuredRoundsCount}/{plannedRoundsCount} Configured
                    </span>
                  </div>

                  {/* Quick Action: Set as Live Round */}
                  {selectedBankRound !== "All" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettings(prev => ({
                          ...prev,
                          Active_Edition: selectedEdition,
                          Active_Round: activeTargetRound
                        }));
                        showToast(`Set active live round to: ${activeTargetRound} (${selectedEdition})! Click "Save Settings" in Control Center to commit.`);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.4rem 0.85rem',
                        backgroundColor: isCurrentlyActiveLive ? 'rgba(16, 185, 129, 0.18)' : 'rgba(37, 99, 235, 0.15)',
                        border: `1px solid ${isCurrentlyActiveLive ? 'rgba(16, 185, 129, 0.4)' : 'rgba(37, 99, 235, 0.4)'}`,
                        borderRadius: '999px',
                        color: isCurrentlyActiveLive ? '#34D399' : '#60A5FA',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <span>{isCurrentlyActiveLive ? "✓ Active Live for Participants" : `🚀 Set ${activeTargetRound} as Live for Participants`}</span>
                    </button>
                  )}
                </div>

                <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Choose a round below to add or edit its questions, then set it live when ready.
                </p>

                {/* ROUND PILLS */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  flexWrap: 'nowrap',
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                  padding: '0.35rem',
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '999px',
                  border: '1px solid var(--border-light)'
                }}>
                  {/* All Rounds Pill */}
                  <button
                    type="button"
                    onClick={() => setSelectedBankRound("All")}
                    style={{
                      padding: '0.42rem 0.9rem',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      backgroundColor: selectedBankRound === "All" ? 'var(--accent)' : 'transparent',
                      border: 'none',
                      color: selectedBankRound === "All" ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.84rem',
                      fontWeight: selectedBankRound === "All" ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    All Rounds ({editionQuestions.length})
                  </button>

                  {/* Individual Round Pills */}
                  {uniqueRoundsInEdition.map(r => {
                    const count = editionQuestions.filter(q => q.round === r).length;
                    const isSelected = selectedBankRound === r || (selectedBankRound === "All" && activeTargetRound === r);
                    const isActiveLive = settings.Active_Round === r && (settings.Active_Edition || "New Testament (3 chapters daily)") === selectedEdition;

                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setSelectedBankRound(r);
                          setAiRound(r);
                          setBulkRound(r);
                          setQuestionForm(prev => ({ ...prev, round: r, edition: selectedEdition }));
                          if (editingQuestionId) handleCancelEdit();
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.9rem',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          backgroundColor: isSelected ? 'var(--accent)' : (isActiveLive ? 'rgba(16, 185, 129, 0.12)' : 'transparent'),
                          border: `1px solid ${isSelected ? 'var(--accent)' : (isActiveLive ? 'rgba(16, 185, 129, 0.3)' : 'transparent')}`,
                          color: isSelected ? '#fff' : (isActiveLive ? '#34D399' : 'var(--text-primary)'),
                          fontSize: '0.84rem',
                          fontWeight: isSelected || isActiveLive ? 700 : 500,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span>{r}</span>
                        <span style={{
                          fontSize: '0.76rem',
                          opacity: isSelected ? 0.8 : 0.6,
                          fontWeight: 600
                        }}>
                          ({count})
                        </span>
                        {isActiveLive && !isSelected && (
                          <span style={{ fontSize: '0.65rem', color: '#34D399' }}>●</span>
                        )}
                      </button>
                    );
                  })}

                  {/* + Add Round Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const lowestMissing = getLowestMissingRound(uniqueRoundsInEdition);
                      setNewRoundInputName(lowestMissing);
                      setShowCustomRoundInput(prev => !prev);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.42rem 0.85rem',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      backgroundColor: showCustomRoundInput ? 'rgba(37, 99, 235, 0.15)' : 'transparent',
                      border: `1px dashed ${showCustomRoundInput ? 'var(--accent)' : 'var(--border)'}`,
                      color: showCustomRoundInput ? '#60A5FA' : 'var(--text-secondary)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent-hover)'; }}
                    onMouseOut={(e) => { e.currentTarget.style.borderColor = showCustomRoundInput ? 'var(--accent)' : 'var(--border)'; e.currentTarget.style.color = showCustomRoundInput ? '#60A5FA' : 'var(--text-secondary)'; }}
                  >
                    <PlusCircle size={14} /> Add Round
                  </button>
                </div>

                {/* INLINE NEW ROUND INPUT & SUGGESTIONS */}
                {showCustomRoundInput && (
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.55rem',
                    marginTop: '0.85rem',
                    padding: '0.75rem 1rem',
                    backgroundColor: 'var(--surface-secondary)',
                    borderRadius: '0.65rem',
                    border: '1.5px solid var(--accent)',
                    boxShadow: '0 4px 15px rgba(37, 99, 235, 0.15)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <PlusCircle size={16} style={{ color: 'var(--accent)' }} />
                      <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                        Round Name:
                      </span>
                    </div>

                    <input
                      type="text"
                      placeholder="e.g. Round 1, Round 5, Final Round..."
                      value={newRoundInputName}
                      onChange={(e) => setNewRoundInputName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddNewRound(newRoundInputName);
                        } else if (e.key === 'Escape') {
                          setShowCustomRoundInput(false);
                        }
                      }}
                      autoFocus
                      style={{
                        flex: '1 1 160px',
                        padding: '0.45rem 0.75rem',
                        backgroundColor: 'var(--surface)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '0.45rem',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        fontWeight: '700',
                        outline: 'none'
                      }}
                    />

                    {/* Quick Suggestion Chips */}
                    {getRoundSuggestions(uniqueRoundsInEdition).length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Suggestions:</span>
                        {getRoundSuggestions(uniqueRoundsInEdition).map(sugg => (
                          <button
                            key={sugg}
                            type="button"
                            onClick={() => handleAddNewRound(sugg)}
                            style={{
                              padding: '0.2rem 0.55rem',
                              backgroundColor: 'rgba(37, 99, 235, 0.12)',
                              border: '1px solid rgba(37, 99, 235, 0.35)',
                              borderRadius: '0.35rem',
                              color: '#60A5FA',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            + {sugg}
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <button
                        type="button"
                        onClick={() => handleAddNewRound(newRoundInputName)}
                        style={{
                          padding: '0.45rem 0.95rem',
                          backgroundColor: 'var(--accent)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '0.45rem',
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        Add & Switch
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowCustomRoundInput(false)}
                        style={{
                          padding: '0.45rem 0.65rem',
                          backgroundColor: 'transparent',
                          color: 'var(--text-secondary)',
                          border: 'none',
                          fontSize: '0.82rem',
                          cursor: 'pointer'
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2-COLUMN LAYOUT: QUESTION BUILDER + QUESTION BANK */}
              <div className="quiz-admin-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '1.5rem', alignItems: 'flex-start' }}>
                
                {/* Form Column (Question Builder) */}
                <div style={{
                  backgroundColor: 'var(--surface)',
                  borderRadius: '1.15rem',
                  border: `1.5px solid ${editingQuestionId ? 'var(--accent)' : 'var(--border)'}`,
                  padding: '1.35rem',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {editingQuestionId ? "Edit Question" : "Step 2: Add Questions"}
                    </span>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(59, 130, 246, 0.12)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      color: '#60A5FA',
                    }}>
                      Adding to {activeTargetRound}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {/* Mode Toggle Pills */}
                    <div style={{
                      display: 'flex',
                      backgroundColor: 'var(--surface-secondary)',
                      borderRadius: '999px',
                      padding: '0.25rem',
                      border: '1px solid var(--border-light)',
                      gap: '0.2rem',
                      flexWrap: 'nowrap',
                      overflowX: 'auto',
                      scrollbarWidth: 'none',
                      width: '100%'
                    }}>
                      <button
                        type="button"
                        onClick={() => setBuilderMode("single")}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.85rem',
                          borderRadius: '999px',
                          border: 'none',
                          flex: '1 0 auto',
                          whiteSpace: 'nowrap',
                          backgroundColor: builderMode === "single" ? 'var(--accent)' : 'transparent',
                          color: builderMode === "single" ? '#fff' : 'var(--text-secondary)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {editingQuestionId ? <Pencil size={13} /> : <PlusCircle size={13} />}
                        <span>{editingQuestionId ? "Edit Question" : "Single Question"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBuilderMode("bulk");
                          setBulkEdition(selectedEdition);
                          setBulkRound(activeTargetRound);
                          if (editingQuestionId) handleCancelEdit();
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.85rem',
                          borderRadius: '999px',
                          border: 'none',
                          flex: '1 0 auto',
                          whiteSpace: 'nowrap',
                          backgroundColor: builderMode === "bulk" ? 'var(--accent)' : 'transparent',
                          color: builderMode === "bulk" ? '#fff' : 'var(--text-secondary)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Upload size={13} />
                        <span>Bulk Import</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBuilderMode("ai");
                          setAiEdition(selectedEdition);
                          setAiRound(activeTargetRound);
                          if (editingQuestionId) handleCancelEdit();
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.85rem',
                          borderRadius: '999px',
                          border: 'none',
                          flex: '1 0 auto',
                          whiteSpace: 'nowrap',
                          backgroundColor: builderMode === "ai" ? 'var(--accent)' : 'transparent',
                          color: builderMode === "ai" ? '#fff' : 'var(--text-secondary)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Sparkles size={13} style={{ color: builderMode === "ai" ? '#FDE68A' : '#F59E0B' }} />
                        <span>AI Generator</span>
                      </button>
                    </div>

                    {editingQuestionId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          backgroundColor: 'rgba(255, 255, 255, 0.08)',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '0.4rem',
                          fontSize: '0.78rem',
                          cursor: 'pointer'
                        }}
                      >
                        <X size={14} /> Cancel Edit
                      </button>
                    )}
                  </div>

                  {/* Target Round Badge */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.5rem 0.75rem',
                    backgroundColor: 'var(--surface-secondary)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.55rem',
                    marginBottom: '1rem',
                    fontSize: '0.82rem',
                    flexWrap: 'wrap'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Target:</span>
                      <strong style={{ color: '#60A5FA', fontSize: '0.88rem' }}>{activeTargetRound}</strong>
                      <span style={{ color: 'var(--text-secondary)' }}>•</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{selectedEdition}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      {uniqueRoundsInEdition.length > 1 && (
                        <select
                          value={activeTargetRound}
                          onChange={(e) => {
                            const r = e.target.value;
                            setSelectedBankRound(r);
                            setQuestionForm(prev => ({ ...prev, round: r, edition: selectedEdition }));
                            setBulkRound(r);
                            setBulkEdition(selectedEdition);
                            setAiRound(r);
                            setAiEdition(selectedEdition);
                            if (editingQuestionId) handleCancelEdit();
                          }}
                          style={{
                            padding: '0.2rem 0.45rem',
                            backgroundColor: 'var(--surface)',
                            border: '1px solid var(--border)',
                            borderRadius: '0.35rem',
                            color: 'var(--text-primary)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            outline: 'none',
                            cursor: 'pointer'
                          }}
                        >
                          {uniqueRoundsInEdition.map(r => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const lowestMissing = getLowestMissingRound(uniqueRoundsInEdition);
                          setNewRoundInputName(lowestMissing);
                          setShowCustomRoundInput(true);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          padding: '0.2rem 0.45rem',
                          backgroundColor: 'rgba(37, 99, 235, 0.12)',
                          border: '1px solid rgba(37, 99, 235, 0.3)',
                          borderRadius: '0.35rem',
                          color: '#60A5FA',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <PlusCircle size={11} /> + Round
                      </button>
                    </div>
                  </div>

                  {builderMode === "single" ? (
                    <form onSubmit={(e) => {
                      // Inject activeTargetRound and selectedEdition into form before submit
                      questionForm.round = activeTargetRound;
                      questionForm.edition = selectedEdition;
                      handleFormSubmit(e);
                    }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                          Question Prompt
                        </label>
                        <textarea
                          rows={3}
                          value={questionForm.question}
                          onChange={(e) => setQuestionForm(prev => ({ ...prev, question: e.target.value }))}
                          placeholder="Enter the question text..."
                          required
                          style={{
                            width: '100%',
                            padding: '0.75rem 0.9rem',
                            backgroundColor: 'var(--surface-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: '0.5rem',
                            color: 'var(--text-primary)',
                            fontSize: '0.9rem',
                            outline: 'none',
                            boxSizing: 'border-box',
                            resize: 'vertical'
                          }}
                        />
                      </div>

                      {/* 4 Options with Radio Select */}
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                          Options & Correct Answer (Click radio dot):
                        </label>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {[1, 2, 3, 4].map(num => {
                            const isCorrect = questionForm.correctAnswer === questionForm[`option${num}`] && questionForm[`option${num}`] !== "";

                            return (
                              <div 
                                key={num} 
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.65rem',
                                  backgroundColor: isCorrect ? 'rgba(16, 185, 129, 0.12)' : 'var(--surface-secondary)',
                                  border: `1px solid ${isCorrect ? 'var(--success)' : 'var(--border)'}`,
                                  borderRadius: '0.5rem',
                                  padding: '0.35rem 0.65rem',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <input
                                  type="radio"
                                  name="correctAnswerOption"
                                  checked={isCorrect}
                                  onChange={() => {
                                    if (questionForm[`option${num}`]) {
                                      setQuestionForm(prev => ({ ...prev, correctAnswer: prev[`option${num}`] }));
                                    }
                                  }}
                                  style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                                />
                                <input
                                  type="text"
                                  placeholder={`Option ${num}`}
                                  value={questionForm[`option${num}`]}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuestionForm(prev => {
                                      const updated = { ...prev, [`option${num}`]: val };
                                      if (prev.correctAnswer === prev[`option${num}`]) {
                                        updated.correctAnswer = val;
                                      }
                                      return updated;
                                    });
                                  }}
                                  required
                                  style={{
                                    flex: 1,
                                    backgroundColor: 'transparent',
                                    border: 'none',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.88rem',
                                    outline: 'none'
                                  }}
                                />
                                {isCorrect && (
                                  <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 700 }}>
                                    ✓ Correct
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <button
                          type="submit"
                          disabled={loading}
                          style={{
                            flex: 1,
                            padding: '0.85rem',
                            background: editingQuestionId ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '0.6rem',
                            fontSize: '0.95rem',
                            fontWeight: '700',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem'
                          }}
                        >
                          {editingQuestionId ? <Save size={16} /> : <PlusCircle size={16} />}
                          <span>{editingQuestionId ? "Update Question" : `Add Question to ${activeTargetRound}`}</span>
                        </button>

                        {editingQuestionId && (
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            style={{
                              padding: '0.85rem 1rem',
                              backgroundColor: 'var(--surface-secondary)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border-light)',
                              borderRadius: '0.6rem',
                              fontSize: '0.9rem',
                              fontWeight: '600',
                              cursor: 'pointer'
                            }}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  ) : builderMode === "bulk" ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {/* Sample format loader buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => handleBulkTextChange(sampleQABlock)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            backgroundColor: 'rgba(37, 99, 235, 0.12)',
                            border: '1px solid rgba(37, 99, 235, 0.3)',
                            borderRadius: '0.4rem',
                            color: 'var(--accent-hover)',
                            fontSize: '0.78rem',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          <FileText size={13} /> Sample Q&A
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBulkTextChange(sampleTableBlock)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.12)',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            borderRadius: '0.4rem',
                            color: '#34D399',
                            fontSize: '0.78rem',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          <ListOrdered size={13} /> Sample Table
                        </button>

                        {bulkText && (
                          <button
                            type="button"
                            onClick={() => handleBulkTextChange("")}
                            style={{
                              padding: '0.35rem 0.65rem',
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              border: '1px solid var(--border-light)',
                              borderRadius: '0.4rem',
                              color: 'var(--text-secondary)',
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      {/* Textarea */}
                      <textarea
                        rows={10}
                        value={bulkText}
                        onChange={(e) => handleBulkTextChange(e.target.value)}
                        placeholder={`Paste questions document for ${activeTargetRound} here...\n\nExample:\n1. Who was the first king of Israel?\nA. David\nB. Saul\nC. Solomon\nD. Samuel\nAnswer: B`}
                        style={{
                          width: '100%',
                          padding: '0.85rem',
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border)',
                          borderRadius: '0.65rem',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          fontFamily: 'monospace',
                          lineHeight: '1.45',
                          outline: 'none',
                          boxSizing: 'border-box',
                          resize: 'vertical'
                        }}
                      />

                      {/* Realtime parse result & action */}
                      {bulkText.trim() && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '0.5rem',
                            backgroundColor: parsedBulk.questions.length > 0 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                            border: `1px solid ${parsedBulk.questions.length > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                          }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: parsedBulk.questions.length > 0 ? '#34D399' : '#F87171' }}>
                              {parsedBulk.questions.length > 0 
                                ? `✓ ${parsedBulk.questions.length} Question${parsedBulk.questions.length > 1 ? 's' : ''} detected for ${activeTargetRound}` 
                                : "No valid questions detected."}
                            </span>

                            <button
                              type="button"
                              disabled={parsedBulk.questions.length === 0 || bulkImporting}
                              onClick={async () => {
                                setBulkEdition(selectedEdition);
                                setBulkRound(activeTargetRound);
                                await handleExecuteBulkImport();
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.5rem 1rem',
                                backgroundColor: 'var(--success)',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '0.45rem',
                                fontSize: '0.84rem',
                                fontWeight: '700',
                                cursor: parsedBulk.questions.length === 0 || bulkImporting ? 'not-allowed' : 'pointer',
                                opacity: parsedBulk.questions.length === 0 || bulkImporting ? 0.6 : 1,
                                boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)'
                              }}
                            >
                              <Upload size={14} />
                              <span>{bulkImporting ? "Importing..." : `Import All (${parsedBulk.questions.length})`}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* AI GENERATOR VIEW INSIDE QUESTION BUILDER */
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <h4 style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#F59E0B' }}>
                            <Sparkles size={16} /> AI Scripture Generator
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                              Target Destination:
                            </span>
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              backgroundColor: 'rgba(245, 158, 11, 0.15)',
                              color: '#F59E0B',
                              border: '1px solid rgba(245, 158, 11, 0.3)',
                              padding: '0.15rem 0.5rem',
                              borderRadius: '0.35rem'
                            }}>
                              {activeTargetRound} • {selectedEdition}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowApiKeySetting(!showApiKeySetting)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            backgroundColor: 'rgba(255, 255, 255, 0.06)',
                            border: '1px solid var(--border-light)',
                            borderRadius: '0.4rem',
                            color: 'var(--text-secondary)',
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          <Key size={12} /> {showApiKeySetting ? "Hide Key" : "Gemini Key"}
                        </button>
                      </div>

                      {/* Optional Gemini API Key Box */}
                      {showApiKeySetting && (
                        <div style={{
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border)',
                          borderRadius: '0.65rem',
                          padding: '0.85rem',
                          marginBottom: '0.25rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <label style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-primary)' }}>
                              Google Gemini API Key
                            </label>
                            <a
                              href="https://aistudio.google.com/app/apikey"
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: '0.74rem', color: 'var(--accent-hover)', textDecoration: 'none' }}
                            >
                              Get Free Key ↗
                            </a>
                          </div>

                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <input
                              type="password"
                              value={aiApiKey}
                              onChange={(e) => setAiApiKey(e.target.value)}
                              placeholder="AIzaSy... (Gemini API key)"
                              style={{
                                flex: 1,
                                minWidth: '160px',
                                padding: '0.5rem 0.75rem',
                                backgroundColor: 'var(--surface)',
                                border: '1px solid var(--border-light)',
                                borderRadius: '0.45rem',
                                color: 'var(--text-primary)',
                                fontSize: '0.82rem',
                                outline: 'none'
                              }}
                            />

                            <button
                              type="button"
                              disabled={savingApiKey || !aiApiKey.trim()}
                              onClick={handleSaveApiKeyToDatabase}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.5rem 0.85rem',
                                backgroundColor: 'var(--accent)',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '0.45rem',
                                fontSize: '0.8rem',
                                fontWeight: '700',
                                cursor: savingApiKey || !aiApiKey.trim() ? 'not-allowed' : 'pointer',
                                opacity: savingApiKey || !aiApiKey.trim() ? 0.6 : 1
                              }}
                            >
                              <Save size={13} />
                              <span>{savingApiKey ? "Saving..." : "Save"}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* AI Generator Form */}
                      <form onSubmit={(e) => {
                        setAiEdition(selectedEdition);
                        setAiRound(activeTargetRound);
                        handleTriggerAIGenerate(e, selectedEdition, activeTargetRound);
                      }} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

                        {/* Scripture Passage Input */}
                        <div>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                            Scripture Passage Range
                          </label>
                          <input
                            type="text"
                            value={aiScripture}
                            onChange={(e) => setAiScripture(e.target.value)}
                            placeholder="e.g. Genesis 1 - 3, Luke 1 - 2, Romans 8"
                            required
                            style={{
                              width: '100%',
                              padding: '0.65rem 0.85rem',
                              backgroundColor: 'var(--surface-secondary)',
                              border: '1px solid var(--border)',
                              borderRadius: '0.5rem',
                              color: 'var(--text-primary)',
                              fontSize: '0.88rem',
                              fontWeight: '600',
                              outline: 'none',
                              boxSizing: 'border-box'
                            }}
                          />

                          {/* Quick Passage chips */}
                          <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                            {["Genesis 1-3", "Luke 1-2", "Romans 8", "Hebrews 11", "Psalms 23-27"].map(ex => (
                              <button
                                key={ex}
                                type="button"
                                onClick={() => setAiScripture(ex)}
                                style={{
                                  padding: '0.2rem 0.5rem',
                                  fontSize: '0.73rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-secondary)',
                                  cursor: 'pointer'
                                }}
                              >
                                {ex}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Question Count & Difficulty in 2 cols */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                              Count
                            </label>
                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              {[5, 10, 15, 20].map(cnt => (
                                <button
                                  key={cnt}
                                  type="button"
                                  onClick={() => setAiCount(cnt)}
                                  style={{
                                    flex: 1,
                                    padding: '0.5rem 0.2rem',
                                    backgroundColor: aiCount === cnt ? '#F59E0B' : 'var(--surface-secondary)',
                                    color: aiCount === cnt ? '#fff' : 'var(--text-secondary)',
                                    border: `1px solid ${aiCount === cnt ? '#F59E0B' : 'var(--border)'}`,
                                    borderRadius: '0.4rem',
                                    fontSize: '0.82rem',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {cnt}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                              Difficulty
                            </label>
                            <select
                              value={aiDifficulty}
                              onChange={(e) => setAiDifficulty(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '0.5rem 0.65rem',
                                backgroundColor: 'var(--surface-secondary)',
                                border: '1px solid var(--border)',
                                borderRadius: '0.4rem',
                                color: 'var(--text-primary)',
                                fontSize: '0.82rem',
                                outline: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="Balanced">Balanced</option>
                              <option value="Easy">Easy</option>
                              <option value="Challenging">Challenging</option>
                            </select>
                          </div>
                        </div>

                        {/* Extra Instructions */}
                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>
                            Extra Instructions (Optional)
                          </label>
                          <input
                            type="text"
                            value={aiCustomInstructions}
                            onChange={(e) => setAiCustomInstructions(e.target.value)}
                            placeholder="e.g. Focus on memory verses and faith"
                            style={{
                              width: '100%',
                              padding: '0.55rem 0.75rem',
                              backgroundColor: 'var(--surface-secondary)',
                              border: '1px solid var(--border)',
                              borderRadius: '0.45rem',
                              color: 'var(--text-primary)',
                              fontSize: '0.82rem',
                              outline: 'none',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={aiGenerating}
                          style={{
                            width: '100%',
                            padding: '0.8rem',
                            background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '0.55rem',
                            fontSize: '0.92rem',
                            fontWeight: '800',
                            cursor: aiGenerating ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            boxShadow: '0 6px 20px rgba(245, 158, 11, 0.35)',
                            marginTop: '0.25rem',
                            opacity: aiGenerating ? 0.7 : 1
                          }}
                        >
                          <Sparkles size={16} />
                          <span>{aiGenerating ? `Generating ${aiCount} Questions...` : `Generate ${aiCount} Questions with AI`}</span>
                        </button>
                      </form>

                      {/* Generated Questions Review List inside Builder */}
                      {aiGeneratedQuestions.length > 0 && (
                        <div style={{
                          marginTop: '0.75rem',
                          paddingTop: '0.75rem',
                          borderTop: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.75rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#34D399', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Check size={16} color="#10B981" /> Generated ({aiGeneratedQuestions.length})
                            </span>

                            <div style={{ display: 'flex', gap: '0.35rem' }}>
                              <button
                                type="button"
                                disabled={aiSaving}
                                onClick={async () => {
                                  setAiEdition(selectedEdition);
                                  setAiRound(activeTargetRound);
                                  await handleSaveAIGeneratedToBank(selectedEdition, activeTargetRound);
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.45rem 0.85rem',
                                  backgroundColor: 'var(--success)',
                                  color: '#fff',
                                  border: 'none',
                                  borderRadius: '0.45rem',
                                  fontSize: '0.82rem',
                                  fontWeight: '700',
                                  cursor: aiSaving ? 'not-allowed' : 'pointer',
                                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)'
                                }}
                              >
                                <Save size={13} />
                                <span>{aiSaving ? "Saving..." : `Save to Bank`}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setAiGeneratedQuestions([])}
                                style={{
                                  padding: '0.45rem 0.65rem',
                                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                  border: '1px solid var(--border-light)',
                                  borderRadius: '0.45rem',
                                  color: 'var(--text-secondary)',
                                  fontSize: '0.78rem',
                                  cursor: 'pointer'
                                }}
                              >
                                Discard
                              </button>
                            </div>
                          </div>

                          {/* Scrollable editable cards */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '420px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                            {aiGeneratedQuestions.map((q, idx) => (
                              <div
                                key={idx}
                                style={{
                                  backgroundColor: 'var(--surface-secondary)',
                                  border: '1px solid var(--border-light)',
                                  borderRadius: '0.65rem',
                                  padding: '0.85rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                  <span style={{ fontSize: '0.74rem', fontWeight: 800, backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B', padding: '0.15rem 0.45rem', borderRadius: '0.3rem' }}>
                                    #{idx + 1}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveAIQuestion(idx)}
                                    title="Remove this question"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      color: '#F87171',
                                      cursor: 'pointer',
                                      padding: '0.2rem'
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>

                                <textarea
                                  rows={2}
                                  value={q.question}
                                  onChange={(e) => handleUpdateAIQuestionField(idx, 'question', e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '0.5rem 0.65rem',
                                    backgroundColor: 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '0.4rem',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.84rem',
                                    fontWeight: '600',
                                    marginBottom: '0.5rem',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                    resize: 'vertical'
                                  }}
                                />

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                                  {[
                                    { key: 'option1', label: 'A' },
                                    { key: 'option2', label: 'B' },
                                    { key: 'option3', label: 'C' },
                                    { key: 'option4', label: 'D' }
                                  ].map((opt) => {
                                    const isCorrect = q.correctAnswer === q[opt.key] && q[opt.key] !== "";

                                    return (
                                      <div 
                                        key={opt.key}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.5rem',
                                          backgroundColor: isCorrect ? 'rgba(16, 185, 129, 0.12)' : 'var(--surface)',
                                          border: `1px solid ${isCorrect ? 'var(--success)' : 'var(--border-light)'}`,
                                          borderRadius: '0.45rem',
                                          padding: '0.35rem 0.65rem',
                                          transition: 'all 0.15s ease',
                                          boxSizing: 'border-box',
                                          width: '100%'
                                        }}
                                      >
                                        <input
                                          type="radio"
                                          name={`correct_ai_mini_${idx}`}
                                          checked={isCorrect}
                                          onChange={() => handleSelectAICorrectAnswer(idx, q[opt.key])}
                                          style={{ cursor: 'pointer', transform: 'scale(1.1)', flexShrink: 0 }}
                                          title="Set as correct answer"
                                        />
                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: isCorrect ? '#34D399' : 'var(--text-secondary)', flexShrink: 0 }}>
                                          {opt.label}.
                                        </span>
                                        <input
                                          type="text"
                                          value={q[opt.key]}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            handleUpdateAIQuestionField(idx, opt.key, val);
                                            if (isCorrect) {
                                              handleSelectAICorrectAnswer(idx, val);
                                            }
                                          }}
                                          style={{
                                            flex: 1,
                                            minWidth: 0,
                                            width: '100%',
                                            backgroundColor: 'transparent',
                                            border: 'none',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.84rem',
                                            outline: 'none',
                                            padding: '0.15rem 0'
                                          }}
                                        />
                                        {isCorrect && (
                                          <span style={{ fontSize: '0.74rem', color: 'var(--success)', fontWeight: 800, flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                            ✓ Correct
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Persistent Round Question Bank Column */}
                <div style={{
                  backgroundColor: 'var(--surface)',
                  borderRadius: '1rem',
                  border: '1px solid var(--border)',
                  padding: '1.5rem',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)'
                }}>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: '800', margin: 0 }}>
                        {selectedBankRound === "All" ? `All Questions (${editionQuestions.length})` : `${selectedBankRound} Questions (${editionQuestions.filter(q => q.round === selectedBankRound).length})`}
                      </h3>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {selectedEdition}
                      </span>
                    </div>

                    {/* Actions: Clear Questions & Delete Round */}
                    {selectedBankRound !== "All" && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {editionQuestions.filter(q => q.round === selectedBankRound).length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleClearRoundQuestions(selectedBankRound)}
                            title={`Clear all questions from ${selectedBankRound}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.35rem 0.65rem',
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              borderRadius: '0.45rem',
                              color: '#F87171',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.2)'; }}
                            onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'; }}
                          >
                            <Trash2 size={13} /> Clear Questions
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteRound(selectedBankRound)}
                          title={`Delete ${selectedBankRound} from this track`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.15)',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            borderRadius: '0.45rem',
                            color: '#EF4444',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.25)'; }}
                          onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)'; }}
                        >
                          <X size={13} /> Delete Round
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Questions Scroll Area */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '550px', overflowY: 'auto', paddingRight: '0.35rem' }}>
                    {editionQuestions.filter(q => selectedBankRound === "All" || q.round === selectedBankRound).length === 0 ? (
                      <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <p style={{ margin: '0 0 0.5rem 0', fontWeight: 700, color: 'var(--text-primary)' }}>
                          No questions saved in {selectedBankRound === "All" ? selectedEdition : `${selectedBankRound} (${selectedEdition})`}.
                        </p>
                        <span style={{ fontSize: '0.85rem' }}>
                          Type your question on the left and click <strong>"Add Question to {activeTargetRound}"</strong> to begin!
                        </span>
                      </div>
                    ) : (
                      editionQuestions
                        .filter(q => selectedBankRound === "All" || q.round === selectedBankRound)
                        .map((q) => {
                          const isBeingEdited = editingQuestionId === q.id;

                          return (
                            <div
                              key={q.id}
                              style={{
                                backgroundColor: isBeingEdited ? 'rgba(37, 99, 235, 0.12)' : 'var(--surface-secondary)',
                                border: `1px solid ${isBeingEdited ? 'var(--accent)' : 'var(--border-light)'}`,
                                borderRadius: '0.75rem',
                                padding: '1rem',
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                alignItems: 'flex-start',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <div style={{ flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, backgroundColor: 'var(--accent-light)', color: 'var(--accent-hover)', padding: '0.15rem 0.5rem', borderRadius: '0.3rem' }}>
                                    {q.round}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>ID: {q.id}</span>
                                  {isBeingEdited && (
                                    <span style={{ fontSize: '0.7rem', color: 'var(--accent-hover)', fontWeight: 700 }}>
                                      [Editing]
                                    </span>
                                  )}
                                </div>

                                <p style={{ margin: '0 0 0.75rem 0', fontWeight: '600', fontSize: '0.92rem', color: 'var(--text-primary)', lineHeight: '1.4' }}>
                                  {q.question}
                                </p>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.45rem' }}>
                                  {[
                                    { label: 'A', text: q.option1 },
                                    { label: 'B', text: q.option2 },
                                    { label: 'C', text: q.option3 },
                                    { label: 'D', text: q.option4 }
                                  ].filter(o => o.text).map((opt, i) => {
                                    const isAnswer = opt.text === q.correctAnswer;
                                    return (
                                      <div
                                        key={i}
                                        style={{
                                          fontSize: '0.8rem',
                                          padding: '0.35rem 0.6rem',
                                          borderRadius: '0.4rem',
                                          backgroundColor: isAnswer ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                                          color: isAnswer ? '#34D399' : 'var(--text-secondary)',
                                          border: `1px solid ${isAnswer ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255, 255, 255, 0.06)'}`,
                                          fontWeight: isAnswer ? '700' : '400',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          wordBreak: 'break-word',
                                          lineHeight: '1.35'
                                        }}
                                      >
                                        <span style={{ fontWeight: 800, color: isAnswer ? '#34D399' : 'var(--text-secondary)', flexShrink: 0 }}>
                                          {isAnswer ? '✓ ' : ''}{opt.label}.
                                        </span>
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                          {opt.text}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Action Buttons: Edit and Delete */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flexShrink: 0 }}>
                                <button
                                  onClick={() => handleStartEdit(q)}
                                  title="Edit question"
                                  style={{
                                    backgroundColor: isBeingEdited ? 'var(--accent)' : 'rgba(37, 99, 235, 0.12)',
                                    border: '1px solid rgba(37, 99, 235, 0.3)',
                                    color: isBeingEdited ? '#fff' : 'var(--accent-hover)',
                                    padding: '0.45rem',
                                    borderRadius: '0.45rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                >
                                  <Pencil size={15} />
                                </button>

                                <button
                                  onClick={() => handleDeleteQuestion(q.id)}
                                  title="Delete question"
                                  style={{
                                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    color: '#F87171',
                                    padding: '0.45rem',
                                    borderRadius: '0.45rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>

                </div>

              </div>
            </div>
          );
        })()}

        {/* TAB 4: ACTIVITY & SUBMISSIONS (Unified View with Submissions Leaderboard & Live Session Logs) */}
        {(activeTab === 'activity' || activeTab === 'logs' || activeTab === 'leaderboard') && (
          <div style={{
            backgroundColor: 'var(--surface)',
            borderRadius: '1rem',
            border: '1px solid var(--border)',
            padding: '1.5rem',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)',
            maxWidth: '1400px',
            margin: '0 auto'
          }}>
            
            {/* Header: Title + Sub-View Toggle + Refresh */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {activityView === 'submissions' ? (
                    <>
                      <Trophy size={20} style={{ color: '#F59E0B' }} /> Quiz Submissions & Leaderboard
                    </>
                  ) : (
                    <>
                      <Clock size={20} style={{ color: '#3B82F6' }} /> Live Candidate Activity Logs
                    </>
                  )}
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {activityView === 'submissions'
                    ? `Official scores, times taken, and rankings for ${selectedEdition}${selectedActivityRound !== "All" ? ` • ${selectedActivityRound}` : ""}.`
                    : `Live sessions, progress countdowns, and instant time extensions for ${selectedEdition}${selectedActivityRound !== "All" ? ` • ${selectedActivityRound}` : ""}.`}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                {/* Sub-view switcher toggle */}
                <div style={{
                  display: 'flex',
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '0.55rem',
                  padding: '0.2rem',
                  border: '1px solid var(--border-light)',
                  gap: '0.2rem'
                }}>
                  <button
                    type="button"
                    onClick={() => setActivityView("submissions")}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.4rem 0.85rem',
                      borderRadius: '0.45rem',
                      border: 'none',
                      backgroundColor: activityView === "submissions" ? 'var(--accent)' : 'transparent',
                      color: activityView === "submissions" ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Trophy size={14} />
                    <span>Submissions ({sortedResults.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivityView("logs")}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.4rem 0.85rem',
                      borderRadius: '0.45rem',
                      border: 'none',
                      backgroundColor: activityView === "logs" ? 'var(--accent)' : 'transparent',
                      color: activityView === "logs" ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Clock size={14} />
                    <span>Live Logs ({filteredSessions.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={fetchWorkspaceData}
                  title="Refresh activity data"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid var(--border)',
                    borderRadius: '0.5rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.12)'; }}
                  onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)'; }}
                >
                  <RefreshCw size={13} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* ROUND SWITCHER PILL BAR FOR ACTIVITY & SUBMISSIONS */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              overflowX: 'auto',
              paddingBottom: '0.45rem',
              marginBottom: '1.1rem',
              scrollbarWidth: 'thin'
            }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: '0.2rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Filter size={13} /> Round:
              </span>

              {/* All Rounds Pill */}
              <button
                type="button"
                onClick={() => {
                  setSelectedActivityRound("All");
                  setSelectedRoundFilter("All");
                  setSelectedSessionRoundFilter("All");
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.38rem 0.8rem',
                  borderRadius: '0.5rem',
                  backgroundColor: selectedActivityRound === "All" ? 'var(--accent)' : 'rgba(255, 255, 255, 0.04)',
                  border: `1px solid ${selectedActivityRound === "All" ? 'var(--accent)' : 'var(--border-light)'}`,
                  color: selectedActivityRound === "All" ? '#fff' : 'var(--text-secondary)',
                  fontSize: '0.82rem',
                  fontWeight: selectedActivityRound === "All" ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>All Rounds</span>
                <span style={{
                  fontSize: '0.75rem',
                  opacity: selectedActivityRound === "All" ? 0.85 : 0.6,
                  fontWeight: 600
                }}>
                  ({trackResults.length})
                </span>
              </button>

              {/* Individual Round Pills */}
              {uniqueRoundsInEdition.map(r => {
                const subCount = trackResults.filter(res => String(res.round || '').trim().toLowerCase() === String(r).trim().toLowerCase()).length;
                const isSelected = selectedActivityRound === r;
                const isActiveLive = settings.Active_Round === r && (settings.Active_Edition || "New Testament (3 chapters daily)") === selectedEdition;

                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSelectedActivityRound(r);
                      setSelectedRoundFilter(r);
                      setSelectedSessionRoundFilter(r);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.38rem 0.8rem',
                      borderRadius: '0.5rem',
                      backgroundColor: isSelected ? 'var(--accent)' : (isActiveLive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.04)'),
                      border: `1px solid ${isSelected ? 'var(--accent)' : (isActiveLive ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-light)')}`,
                      color: isSelected ? '#fff' : (isActiveLive ? '#34D399' : 'var(--text-primary)'),
                      fontSize: '0.82rem',
                      fontWeight: isSelected || isActiveLive ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span>{r}</span>
                    <span style={{
                      fontSize: '0.75rem',
                      opacity: isSelected ? 0.85 : 0.6,
                      fontWeight: 600
                    }}>
                      ({subCount})
                    </span>
                    {isActiveLive && !isSelected && (
                      <span style={{ fontSize: '0.65rem', color: '#34D399' }}>●</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Metric Summary Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.25rem'
            }}>
              <div style={{
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: '700' }}>
                  Total Started
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#60A5FA', marginTop: '0.15rem' }}>
                  {totalStartedCount}
                </div>
                {uniqueCandidatesStartedCount !== totalStartedCount && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.15rem', fontWeight: '600' }}>
                    {uniqueCandidatesStartedCount} unique candidate{uniqueCandidatesStartedCount === 1 ? '' : 's'}
                  </div>
                )}
              </div>

              <div style={{
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: '700' }}>
                  🟢 In Progress
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#FBBF24', marginTop: '0.15rem' }}>
                  {activeSessionsCount}
                </div>
              </div>

              <div style={{
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: '700' }}>
                  ✅ Submissions
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#34D399', marginTop: '0.15rem' }}>
                  {completedSessionsCount}
                </div>
                {uniqueCompletedCount !== completedSessionsCount && (
                  <div style={{ fontSize: '0.68rem', color: '#F87171', marginTop: '0.15rem', fontWeight: '700' }}>
                    ⚠️ {completedSessionsCount - uniqueCompletedCount} duplicate{(completedSessionsCount - uniqueCompletedCount) === 1 ? '' : 's'} flagged ({uniqueCompletedCount} unique)
                  </div>
                )}
              </div>

              <div style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: '700' }}>
                  ⚠️ Expired / Stalled
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#F87171', marginTop: '0.15rem' }}>
                  {expiredSessionsCount}
                </div>
              </div>
            </div>

            {/* VIEW 1: SUBMISSIONS & LEADERBOARD */}
            {activityView === "submissions" ? (
              <div>
                {/* Submissions Filter Toolbar */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
                  {/* Custom Sort By Dropdown */}
                  <CustomDropdown
                    icon={Sliders}
                    value={`${resultSortBy}_${resultSortOrder}`}
                    accent={true}
                    minWidth="175px"
                    isOpen={openDropdown === 'sort'}
                    onToggle={() => setOpenDropdown(prev => prev === 'sort' ? null : 'sort')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => {
                      const [by, order] = val.split('_');
                      setResultSortBy(by);
                      setResultSortOrder(order);
                    }}
                    options={[
                      { value: 'date_desc', label: '⏱️ Date: Newest First' },
                      { value: 'date_asc', label: '⏱️ Date: Oldest First' },
                      { value: 'time_asc', label: '⚡ Time: Fastest First' },
                      { value: 'time_desc', label: '⏳ Time: Slowest First' },
                      { value: 'score_desc', label: '🏆 Score: Highest First' },
                      { value: 'score_asc', label: '📉 Score: Lowest First' }
                    ]}
                  />

                  {/* Custom Round Filter */}
                  <CustomDropdown
                    icon={Filter}
                    value={effectiveSubmissionsRound}
                    minWidth="140px"
                    isOpen={openDropdown === 'round'}
                    onToggle={() => setOpenDropdown(prev => prev === 'round' ? null : 'round')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => {
                      setSelectedActivityRound(val);
                      setSelectedRoundFilter(val);
                      setSelectedSessionRoundFilter(val);
                    }}
                    options={[
                      { value: 'All', label: 'All Rounds' },
                      ...uniqueRoundsInEdition.map(r => ({ value: r, label: r }))
                    ]}
                  />

                  {/* Custom Team Filter */}
                  <CustomDropdown
                    icon={Users}
                    value={selectedTeamFilter}
                    minWidth="150px"
                    isOpen={openDropdown === 'team'}
                    onToggle={() => setOpenDropdown(prev => prev === 'team' ? null : 'team')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => {
                      setSelectedTeamFilter(val);
                      setSelectedSessionTeamFilter(val);
                    }}
                    options={[
                      { value: 'All', label: 'All Teams' },
                      ...uniqueTeams.map(t => ({ value: t, label: `Team ${t}` }))
                    ]}
                  />
                </div>

                {/* Submissions Table */}
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        <th style={{ padding: '0.55rem 0.6rem', width: '36px', textAlign: 'center' }}>{resultSortBy === "score" ? "Rank" : "#"}</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Candidate</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Team & Round</th>
                        <th
                          style={{ padding: '0.55rem 0.6rem', textAlign: 'center', cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap', color: resultSortBy === "score" ? '#60A5FA' : undefined }}
                          onClick={() => toggleSort("score")}
                          title="Click to sort by score / rank"
                        >
                          Score {resultSortBy === "score" ? (resultSortOrder === "desc" ? "↓" : "↑") : <span style={{ opacity: 0.35 }}>↕</span>}
                        </th>
                        <th
                          style={{ padding: '0.55rem 0.6rem', cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap', color: resultSortBy === "time" ? '#60A5FA' : undefined }}
                          onClick={() => toggleSort("time")}
                          title="Click to sort by time taken"
                        >
                          Time Taken {resultSortBy === "time" ? (resultSortOrder === "desc" ? "↓" : "↑") : <span style={{ opacity: 0.35 }}>↕</span>}
                        </th>
                        <th
                          style={{ padding: '0.55rem 0.6rem', cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap', color: resultSortBy === "date" ? '#60A5FA' : undefined }}
                          onClick={() => toggleSort("date")}
                          title="Click to sort by submission date"
                        >
                          Submitted {resultSortBy === "date" ? (resultSortOrder === "desc" ? "↓" : "↑") : <span style={{ opacity: 0.35 }}>↕</span>}
                        </th>
                        <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedResults.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            No quiz submissions recorded yet for {effectiveSubmissionsRound !== "All" ? `${effectiveSubmissionsRound} in ${selectedEdition}` : selectedEdition}.
                          </td>
                        </tr>
                      ) : (
                        sortedResults.map((r, i) => {
                          const total = r.totalQuestions || 10;
                          const pct = total > 0 ? (r.score / total) : 0;
                          const isHigh = pct >= 0.7;

                          const rawTeam = String(r.team || '').trim();
                          const displayTeam = !rawTeam || rawTeam.toLowerCase() === 'unassigned'
                            ? 'Unassigned'
                            : (rawTeam.toLowerCase().startsWith('team ') ? rawTeam : `Team ${rawTeam}`);
                          const isUnassigned = displayTeam === 'Unassigned';
                          const candidatePhone = String(r.whatsApp || r.whatsapp || "").replace(/\D/g, "").slice(-10);
                          const candidateId = candidatePhone || String(r.fullName || "unknown").trim().toLowerCase();
                          const candidateKey = `${candidateId}_${String(r.round || "").trim().toLowerCase()}`;
                          const candidateSubmissions = submissionsByCandidateRound.get(candidateKey) || [];
                          const hasMultiple = candidateSubmissions.length > 1;
                          const attemptIndex = hasMultiple ? candidateSubmissions.findIndex(sub => sub === r || (sub.timestamp === r.timestamp && sub.score === r.score)) : -1;

                          return (
                            <tr 
                              key={i}
                              style={{ borderBottom: '1px solid var(--border-light)', transition: 'background-color 0.15s ease' }}
                              onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)'; }}
                              onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                            >
                              {/* Index / Rank */}
                              <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: '800', fontSize: '0.8rem', color: (resultSortBy === 'score' && i < 3) ? '#F59E0B' : 'var(--text-secondary)' }}>
                                #{i + 1}
                              </td>

                              {/* Candidate (Name + Phone) */}
                              <td style={{ padding: '0.55rem 0.6rem' }}>
                                <div style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.88rem', lineHeight: '1.25' }}>
                                  {r.fullName}
                                </div>
                                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', fontFamily: 'monospace', marginTop: '0.15rem' }}>
                                  {r.whatsApp || r.whatsapp || "—"}
                                </div>
                              </td>

                              {/* Team & Round */}
                              <td style={{ padding: '0.55rem 0.6rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    backgroundColor: isUnassigned ? 'rgba(255, 255, 255, 0.06)' : 'var(--accent-light)',
                                    color: isUnassigned ? 'var(--text-secondary)' : 'var(--accent-hover)',
                                    padding: '0.15rem 0.5rem',
                                    borderRadius: '0.35rem',
                                    fontSize: '0.75rem',
                                    fontWeight: '700',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    {displayTeam}
                                  </span>
                                  <span style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                    color: 'var(--text-primary)',
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    fontSize: '0.73rem',
                                    fontWeight: '600',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    {r.round}
                                  </span>
                                  {hasMultiple && attemptIndex !== -1 && (
                                    <span style={{
                                      backgroundColor: attemptIndex > 0 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(59, 130, 246, 0.12)',
                                      color: attemptIndex > 0 ? '#F87171' : '#60A5FA',
                                      border: attemptIndex > 0 ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(59, 130, 246, 0.25)',
                                      padding: '0.15rem 0.45rem',
                                      borderRadius: '0.35rem',
                                      fontSize: '0.7rem',
                                      fontWeight: '700',
                                      whiteSpace: 'nowrap'
                                    }} title={attemptIndex > 0 ? `Duplicate submission entry detected (Entry #${attemptIndex + 1})` : `First recorded entry`}>
                                      {attemptIndex > 0 ? `⚠️ Duplicate #${attemptIndex + 1}` : 'Initial'}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Score Badge */}
                              <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'baseline',
                                  gap: '2px',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: isHigh ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                                  border: isHigh ? '1px solid rgba(52, 211, 153, 0.3)' : '1px solid var(--border-light)'
                                }}>
                                  <strong style={{ fontSize: '0.9rem', color: isHigh ? '#34D399' : 'var(--text-primary)' }}>{r.score}</strong>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>/{total}</span>
                                </span>
                              </td>

                              {/* Time Taken */}
                              <td style={{ padding: '0.55rem 0.6rem', whiteSpace: 'nowrap' }}>
                                {(() => {
                                  let timeSpent = r.timeSpentSeconds;
                                  if ((timeSpent === null || timeSpent === undefined) && r.timestamp) {
                                    const sRound = String(r.round || "").trim().toLowerCase();
                                    const sMatch = sessions.find(s => isPhoneMatch(r.whatsApp || r.whatsapp, s.whatsApp || s.whatsapp) && String(s.round || "").trim().toLowerCase() === sRound) ||
                                                   sessions.find(s => isPhoneMatch(r.whatsApp || r.whatsapp, s.whatsApp || s.whatsapp));
                                    if (sMatch && sMatch.startTimestamp) {
                                      const diff = Math.round((new Date(r.timestamp).getTime() - Number(sMatch.startTimestamp)) / 1000);
                                      if (diff > 0 && diff < 86400) {
                                        timeSpent = diff;
                                      }
                                    }
                                  }
                                  const formattedTime = formatTimeSpent(timeSpent);
                                  return (
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: '700', fontSize: '0.8rem', color: formattedTime ? '#60A5FA' : 'var(--text-secondary)' }}>
                                      <Clock size={12} style={{ color: '#60A5FA', flexShrink: 0 }} />
                                      <span>{formattedTime || '—'}</span>
                                    </div>
                                  );
                                })()}
                              </td>

                              {/* Submission Date */}
                              <td style={{ padding: '0.55rem 0.6rem', color: 'var(--text-secondary)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                                {r.timestamp ? new Date(r.timestamp).toLocaleString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                }) : 'N/A'}
                              </td>

                              {/* Actions */}
                              <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleExtendSession(r, 5)}
                                    title={`Grant +5 minutes extension to ${r.fullName || 'candidate'}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      padding: '0.28rem 0.5rem',
                                      backgroundColor: 'rgba(59, 130, 246, 0.12)',
                                      color: '#60A5FA',
                                      border: '1px solid rgba(59, 130, 246, 0.3)',
                                      borderRadius: '0.4rem',
                                      fontSize: '0.73rem',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.25)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.12)'; }}
                                  >
                                    <Clock size={11} />
                                    <span>+5m</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSubmission(r)}
                                    title={hasMultiple && attemptIndex > 0 ? `Delete this duplicate submission entry` : `Delete submission record for ${r.fullName || 'candidate'}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      padding: '0.28rem 0.5rem',
                                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                      color: '#F87171',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      borderRadius: '0.4rem',
                                      fontSize: '0.73rem',
                                      fontWeight: '600',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.22)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'; }}
                                  >
                                    <Trash2 size={11} />
                                    <span>{hasMultiple && attemptIndex > 0 ? 'Delete Duplicate' : 'Delete'}</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* VIEW 2: LIVE SESSION LOGS */
              <div>
                {/* Live Logs Filter Toolbar */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
                  {/* Status Filter */}
                  <CustomDropdown
                    icon={Activity}
                    value={selectedSessionStatusFilter}
                    minWidth="140px"
                    isOpen={openDropdown === 'session_status'}
                    onToggle={() => setOpenDropdown(prev => prev === 'session_status' ? null : 'session_status')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => setSelectedSessionStatusFilter(val)}
                    options={[
                      { value: 'All', label: 'All Statuses' },
                      { value: 'active', label: '🟢 In Progress' },
                      { value: 'completed', label: '✅ Completed' },
                      { value: 'expired', label: '⚠️ Expired' }
                    ]}
                  />

                  {/* Round Filter */}
                  <CustomDropdown
                    icon={Filter}
                    value={selectedSessionRoundFilter}
                    minWidth="140px"
                    isOpen={openDropdown === 'session_round'}
                    onToggle={() => setOpenDropdown(prev => prev === 'session_round' ? null : 'session_round')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => {
                      setSelectedSessionRoundFilter(val);
                      setSelectedActivityRound(val);
                      setSelectedRoundFilter(val);
                    }}
                    options={[
                      { value: 'All', label: 'All Rounds' },
                      ...uniqueRoundsInEdition.map(r => ({ value: r, label: r }))
                    ]}
                  />

                  {/* Team Filter */}
                  <CustomDropdown
                    icon={Users}
                    value={selectedSessionTeamFilter}
                    minWidth="150px"
                    isOpen={openDropdown === 'session_team'}
                    onToggle={() => setOpenDropdown(prev => prev === 'session_team' ? null : 'session_team')}
                    onClose={() => setOpenDropdown(null)}
                    onChange={(val) => {
                      setSelectedSessionTeamFilter(val);
                      setSelectedTeamFilter(val);
                    }}
                    options={[
                      { value: 'All', label: 'All Teams' },
                      ...uniqueSessionTeams.map(t => ({ value: t, label: `Team ${t}` }))
                    ]}
                  />
                </div>

                {/* Sessions Table */}
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        <th style={{ padding: '0.55rem 0.6rem', width: '36px', textAlign: 'center' }}>#</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Candidate</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Team & Round</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Started At</th>
                        <th style={{ padding: '0.55rem 0.6rem' }}>Status & Timing</th>
                        <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>Extend / Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSessions.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            No candidate activity logs recorded yet for {effectiveSessionsRound !== "All" ? `${effectiveSessionsRound} in ${selectedEdition}` : selectedEdition}.
                          </td>
                        </tr>
                      ) : (
                        filteredSessions.map((s, i) => {
                          const rawTeam = String(s.team || '').trim();
                          const displayTeam = !rawTeam || rawTeam.toLowerCase() === 'unassigned'
                            ? 'Unassigned'
                            : (rawTeam.toLowerCase().startsWith('team ') ? rawTeam : `Team ${rawTeam}`);
                          const isUnassigned = displayTeam === 'Unassigned';

                          return (
                            <tr 
                              key={i}
                              style={{ borderBottom: '1px solid var(--border-light)', transition: 'background-color 0.15s ease' }}
                              onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)'; }}
                              onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                            >
                              {/* Index */}
                              <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: '700', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                #{i + 1}
                              </td>

                              {/* Candidate */}
                              <td style={{ padding: '0.55rem 0.6rem' }}>
                                <div style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.88rem', lineHeight: '1.25' }}>
                                  {s.fullName}
                                </div>
                                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', fontFamily: 'monospace', marginTop: '0.15rem' }}>
                                  {s.whatsApp || "—"}
                                </div>
                              </td>

                              {/* Team & Round */}
                              <td style={{ padding: '0.55rem 0.6rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    backgroundColor: isUnassigned ? 'rgba(255, 255, 255, 0.06)' : 'var(--accent-light)',
                                    color: isUnassigned ? 'var(--text-secondary)' : 'var(--accent-hover)',
                                    padding: '0.15rem 0.5rem',
                                    borderRadius: '0.35rem',
                                    fontSize: '0.75rem',
                                    fontWeight: '700',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    {displayTeam}
                                  </span>
                                  <span style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                    color: 'var(--text-primary)',
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    fontSize: '0.73rem',
                                    fontWeight: '600',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    {s.round}
                                  </span>
                                </div>
                              </td>

                              {/* Started At */}
                              <td style={{ padding: '0.55rem 0.6rem', color: 'var(--text-secondary)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                                {s.startTimestamp ? new Date(s.startTimestamp).toLocaleString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                }) : 'N/A'}
                              </td>

                              {/* Status & Timing */}
                              <td style={{ padding: '0.55rem 0.6rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    fontSize: '0.73rem',
                                    fontWeight: '700',
                                    width: 'fit-content',
                                    backgroundColor: s.status === 'active' 
                                      ? 'rgba(16, 185, 129, 0.15)' 
                                      : (s.status === 'completed' ? 'rgba(59, 130, 246, 0.12)' : 'rgba(239, 68, 68, 0.12)'),
                                    color: s.status === 'active' 
                                      ? '#34D399' 
                                      : (s.status === 'completed' ? '#60A5FA' : '#F87171'),
                                    border: `1px solid ${s.status === 'active' 
                                      ? 'rgba(16, 185, 129, 0.3)' 
                                      : (s.status === 'completed' ? 'rgba(59, 130, 246, 0.3)' : 'rgba(239, 68, 68, 0.3)')}`
                                  }}>
                                    <span style={{
                                      width: '5px',
                                      height: '5px',
                                      borderRadius: '50%',
                                      backgroundColor: s.status === 'active' ? '#10B981' : (s.status === 'completed' ? '#3B82F6' : '#EF4444')
                                    }}></span>
                                    {s.statusLabel}
                                  </span>

                                  {s.status === 'active' && s.timeRemainingStr && (
                                    <span style={{ fontSize: '0.72rem', color: '#FBBF24', fontWeight: '700' }}>
                                      ⏱️ {s.timeRemainingStr}
                                    </span>
                                  )}

                                  {s.status === 'completed' && s.formattedTimeSpent && (
                                    <span style={{ fontSize: '0.72rem', color: '#60A5FA', fontWeight: '600' }}>
                                      ⚡ Used {s.formattedTimeSpent}
                                      {s.matchingResult && ` (Score: ${s.matchingResult.score}/${s.matchingResult.totalQuestions || 10})`}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Extend / Action */}
                              <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleExtendSession(s, 5)}
                                    title={`Grant +5 minutes extension to ${s.fullName}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      padding: '0.28rem 0.5rem',
                                      backgroundColor: 'rgba(59, 130, 246, 0.12)',
                                      color: '#60A5FA',
                                      border: '1px solid rgba(59, 130, 246, 0.3)',
                                      borderRadius: '0.4rem',
                                      fontSize: '0.73rem',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.25)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.12)'; }}
                                  >
                                    <Clock size={11} />
                                    <span>+5m</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleExtendSession(s, 10)}
                                    title={`Grant +10 minutes extension to ${s.fullName}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      padding: '0.28rem 0.5rem',
                                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                      color: '#34D399',
                                      border: '1px solid rgba(16, 185, 129, 0.3)',
                                      borderRadius: '0.4rem',
                                      fontSize: '0.73rem',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.25)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.12)'; }}
                                  >
                                    <Timer size={11} />
                                    <span>+10m</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSubmission(s)}
                                    title={`Reset session to allow ${s.fullName} to start fresh`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      padding: '0.28rem 0.5rem',
                                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                      color: '#F87171',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      borderRadius: '0.4rem',
                                      fontSize: '0.73rem',
                                      fontWeight: '600',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.22)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'; }}
                                  >
                                    <RotateCcw size={11} />
                                    <span>Reset</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>
        )}

      </main>

    </div>
  );
}
