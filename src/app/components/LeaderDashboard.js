import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, RefreshCw, LogOut, Trophy, Copy, CheckCheck, Share2, ExternalLink, Check, Search, BookOpen, FileText, Users, X, FileDown, FolderArchive, Archive, Lock, AlertCircle, HelpCircle, Compass, MoreVertical, Award, CheckCircle2, Clock, ChevronDown, ChevronUp, Sparkles, MessageSquare, Bell } from "lucide-react";
import InstallPwaButton from "./InstallPwaButton";
import LeaderTutorialModal from "./LeaderTutorialModal";
import LeaderTourSpotlight from "./LeaderTourSpotlight";
import NotificationReminderModal from "./NotificationReminderModal";
import { generateTeamPdfReport } from "@/lib/pdfReportGenerator";
import { formatTeamName, formatTeamUpper } from "@/lib/teamUtils";

function isPhoneMatch(p1, p2) {
  if (!p1 || !p2) return false;
  const s1 = String(p1).replace(/\D/g, "").replace(/^0+/, "");
  const s2 = String(p2).replace(/\D/g, "").replace(/^0+/, "");
  if (!s1 || !s2) return false;
  if (s1 === s2) return true;
  if (s1.endsWith(s2) || s2.endsWith(s1)) return true;
  const minLen = Math.min(s1.length, s2.length);
  if (minLen >= 8) {
    const end1 = s1.slice(-8);
    const end2 = s2.slice(-8);
    if (end1 === end2) return true;
  }
  return false;
}

function cleanNameString(n) {
  return String(n || "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\b(sis|bro|sister|brother)\b/gi, "")
    .replace(/\b\d+_\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isNameMatch(n1, n2) {
  if (!n1 || !n2) return false;
  const s1 = cleanNameString(n1);
  const s2 = cleanNameString(n2);
  if (!s1 || !s2) return false;
  if (s1 === s2) return true;
  if (s1.includes(s2) || s2.includes(s1)) return true;

  const words1 = s1.split(/\s+/).filter(w => w.length > 2);
  const words2 = s2.split(/\s+/).filter(w => w.length > 2);
  if (words1.length === 0 || words2.length === 0) return false;

  const [shorter, longer] = words1.length <= words2.length ? [words1, words2] : [words2, words1];
  if (shorter.every(w => longer.includes(w))) return true;

  const matchingWords = words1.filter(w => words2.includes(w));
  if (matchingWords.length >= 2) return true;

  return false;
}

export default function LeaderDashboard({ team, onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showSpotlightTour, setShowSpotlightTour] = useState(false);
  const [guideInitialTab, setGuideInitialTab] = useState("workflow");
  const [showReminderModal, setShowReminderModal] = useState(false);
  
  const [selectedDay, setSelectedDay] = useState("");
  const [currentDay, setCurrentDay] = useState("");
  const [currentDayNum, setCurrentDayNum] = useState(1);
  
  const [updates, setUpdates] = useState({});
  const [leaderUpdates, setLeaderUpdates] = useState({});
  const [reflection, setReflection] = useState("");
  const [saving, setSaving] = useState(false);
  const [reportText, setReportText] = useState("");
  const reportRef = useRef(null);

  // Edition and PDF report states
  const [isReadingCompleted, setIsReadingCompleted] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  
  useEffect(() => {
    if (reportText && reportRef.current) {
      reportRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [reportText]);
  
  const [activeTab, setActiveTab] = useState("report");
  const [rosterUpdates, setRosterUpdates] = useState({});
  const [showDays, setShowDays] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [reportVisible, setReportVisible] = useState(true);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [quizCopied, setQuizCopied] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const toolsMenuRef = useRef(null);

  // Quiz Submissions State
  const [quizData, setQuizData] = useState({ results: [], settings: null, availableRounds: [] });
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizRoundFilter, setQuizRoundFilter] = useState("All");
  const [quizSearch, setQuizSearch] = useState("");
  const [quizViewFilter, setQuizViewFilter] = useState("submitted"); // "submitted" | "pending" | "all"
  const [expandedQuizMember, setExpandedQuizMember] = useState(null);
  const [quizBroadcastCopied, setQuizBroadcastCopied] = useState(false);

  const cleanPhone = useCallback((p) => String(p || '').replace(/\D/g, '').replace(/^0+/, ''), []);
  const cleanName = useCallback((n) => String(n || '').replace(/^(sis\.|bro\.|sister|brother|\d+_)\s*/i, '').trim().toLowerCase(), []);

  const fetchTeamQuiz = useCallback(async (isManual = false) => {
    if (!team) return;
    setQuizLoading(true);
    try {
      const res = await fetch(`/api/quiz/team?team=${encodeURIComponent(team)}&t=${Date.now()}`, { cache: 'no-store' });
      const d = await res.json();
      if (res.ok && d.success) {
        setQuizData({
          results: d.results || [],
          settings: d.settings || null,
          availableRounds: d.availableRounds || []
        });
        if (d.settings?.activeRound) {
          setQuizRoundFilter(prev => prev === "All" && d.availableRounds?.includes(d.settings.activeRound) ? d.settings.activeRound : prev);
        }
        if (isManual) showToast("Quiz submissions updated!");
      } else {
        if (isManual) showToast("Could not load quiz submissions", "error");
      }
    } catch (err) {
      console.error("Failed to load quiz submissions:", err);
      if (isManual) showToast("Error loading quiz submissions", "error");
    } finally {
      setQuizLoading(false);
    }
  }, [team]);

  useEffect(() => {
    if (activeTab === 'quiz' && !quizData.settings && !quizLoading) {
      fetchTeamQuiz();
    }
  }, [activeTab, fetchTeamQuiz, quizData.settings, quizLoading]);

  const formatQuizTimestamp = (iso) => {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const formatTimeSpent = (sec) => {
    if (!sec || isNaN(sec)) return null;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const getWhatsAppReminderUrl = (member, roundName) => {
    const rawPhone = member.WhatsApp_Number || member.Whatsapp_Number || member.WhatsApp || member.Phone || member.Phone_Number || '';
    let phone = String(rawPhone).replace(/\D/g, '');
    if (phone.startsWith('0') && phone.length === 11) {
      phone = '234' + phone.slice(1);
    }
    const quizUrl = typeof window !== 'undefined' ? `${window.location.origin}/quiz` : '/quiz';
    const text = encodeURIComponent(`Hi ${member.Member_Name}! 👋 Kindly remember to take our ECCF Bible Reading Challenge Quiz for ${roundName}. Click here to take it: ${quizUrl}`);
    return phone ? `https://wa.me/${phone}?text=${text}` : null;
  };

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setShowToolsMenu(false);
      }
    };
    if (showToolsMenu) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("touchstart", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [showToolsMenu]);
  
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const handleCopyQuizLink = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      const url = `${window.location.origin}/quiz`;
      navigator.clipboard.writeText(url);
      setQuizCopied(true);
      showToast("Quiz Link copied to clipboard! Share with your team.");
      setTimeout(() => setQuizCopied(false), 2500);
    }
  };

  const handleDownloadTeamPdf = async () => {
    setPdfGenerating(true);
    try {
      const filename = await generateTeamPdfReport({
        teamName: team,
        trackerData: data?.trackerData || [],
        settings: data?.settings || {},
        leadersData: data?.leadersData || []
      });
      showToast(`Downloaded: ${filename}`);
    } catch (err) {
      console.error(err);
      showToast("Failed to generate team PDF report", "error");
    } finally {
      setPdfGenerating(false);
    }
  };

  const loadData = (isManualRefresh = false) => {
    setLoading(true);
    return fetch(`/api/data?type=leader&team=${encodeURIComponent(team)}&t=${Date.now()}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(d => {
        setData(d);

        const isArch = d.isArchive === true;
        const startDateStr = d.settings?.Start_Date || new Date().toISOString().split('T')[0];
        const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
        const startDate = sYear ? new Date(sYear, sMonth - 1, sDay) : new Date(startDateStr);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        startDate.setHours(0, 0, 0, 0);

        const diffMs = today.getTime() - startDate.getTime();
        let elapsedDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
        if (elapsedDays < 1) elapsedDays = 1;

        const totalDays = parseInt(d.settings?.Total_Days || 0);

        const isCompleted = isArch || (totalDays > 0 && elapsedDays >= totalDays) ||
                            String(d.settings?.Is_Completed || '').toUpperCase() === 'TRUE' ||
                            String(d.settings?.Status || '').toLowerCase() === 'completed';
        setIsReadingCompleted(isCompleted);

        let activeDay = isArch && totalDays > 0 ? totalDays : elapsedDays;
        if (totalDays > 0 && activeDay > totalDays) {
          activeDay = totalDays;
        }
        const calcCurrentDay = `Day_${activeDay}`;
        
        setCurrentDay(calcCurrentDay);
        setCurrentDayNum(activeDay);
        if (!selectedDay || isArch) setSelectedDay(calcCurrentDay);
        
        setReflection(d.teamReflection || "");
        
        const initialUpdates = {};
        if (d.trackerData) {
          d.trackerData.forEach(member => {
            if (String(member.Status || '').toLowerCase() === 'active') {
              const memberName = String(member.Member_Name || '').trim();
              initialUpdates[memberName] = String(member[selectedDay || calcCurrentDay] || '').toUpperCase() === 'TRUE';
            }
          });
        }
        setUpdates(initialUpdates);

        const initialLeaderUpdates = {};
        if (d.leadersData) {
          d.leadersData.forEach(l => {
            const lName = String(l['Team Leader'] || l.Name || l.Member_Name || '').trim();
            if (lName) {
              initialLeaderUpdates[lName] = String(l[selectedDay || calcCurrentDay] || '').toUpperCase() === 'TRUE';
            }
            const aName = String(l.Assistant || l['Assistant Leader'] || '').trim();
            if (aName && aName.toLowerCase() !== 'n/a' && initialLeaderUpdates[aName] === undefined) {
              initialLeaderUpdates[aName] = String(l[selectedDay || calcCurrentDay] || '').toUpperCase() === 'TRUE';
            }
          });
        }
        setLeaderUpdates(initialLeaderUpdates);

        // Sync roster status display from fresh server data.
        // Clears any stale local overrides (e.g. a member manually set to
        // Active here who was later evicted server-side after a report save).
        if (d.trackerData) {
          const freshRosterStatuses = {};
          d.trackerData.forEach(member => {
            const memberName = String(member.Member_Name || '').trim();
            if (memberName) {
              freshRosterStatuses[memberName] = String(member.Status || 'Active').trim();
            }
          });
          setRosterUpdates(freshRosterStatuses);
        }

        if (activeTab === 'quiz') {
          fetchTeamQuiz();
        }

        if (isManualRefresh === true) showToast("Dashboard is up-to-date!");
        return d;
      })
      .catch(err => {
        if (isManualRefresh === true) showToast("Error refreshing data", "error");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [team]);

  useEffect(() => {
    if (data && data.trackerData) {
      const newUpdates = {};
      data.trackerData.forEach(member => {
        if (String(member.Status || '').toLowerCase() === 'active') {
          const memberName = String(member.Member_Name || '').trim();
          newUpdates[memberName] = String(member[selectedDay] || '').toUpperCase() === 'TRUE';
        }
      });
      setUpdates(newUpdates);
    }
    if (data && data.leadersData) {
      const newLeaderUpdates = {};
      data.leadersData.forEach(l => {
        const lName = String(l['Team Leader'] || l.Name || l.Member_Name || '').trim();
        if (lName) {
          newLeaderUpdates[lName] = String(l[selectedDay] || '').toUpperCase() === 'TRUE';
        }
        const aName = String(l.Assistant || l['Assistant Leader'] || '').trim();
        if (aName && aName.toLowerCase() !== 'n/a' && newLeaderUpdates[aName] === undefined) {
          newLeaderUpdates[aName] = String(l[selectedDay] || '').toUpperCase() === 'TRUE';
        }
      });
      setLeaderUpdates(newLeaderUpdates);
    }
  }, [selectedDay]);

  const leadershipTiles = useMemo(() => {
    if (!data?.leadersData || data.leadersData.length === 0) return [];
    const tiles = [];
    const seen = new Set();
    
    data.leadersData.forEach((l, idx) => {
      const rawName = String(l['Team Leader'] || l.Name || l.Member_Name || '').trim();
      const rawRole = String(l.Role || l.Position || l.Designation || '').toLowerCase();
      const roleLabel = rawRole.includes('asst') || rawRole.includes('assistant') || idx > 0 ? 'Assistant Leader' : 'Team Leader';
      
      if (rawName && !seen.has(rawName.toLowerCase())) {
        seen.add(rawName.toLowerCase());
        tiles.push({
          name: rawName,
          role: roleLabel,
          phone: l.Leader_Phone || l.Phone || ''
        });
      }

      const asstName = String(l.Assistant || l['Assistant Leader'] || '').trim();
      if (asstName && asstName.toLowerCase() !== 'n/a' && !seen.has(asstName.toLowerCase())) {
        seen.add(asstName.toLowerCase());
        tiles.push({
          name: asstName,
          role: 'Assistant Leader',
          phone: l.Assistant_Phone || ''
        });
      }
    });

    return tiles;
  }, [data?.leadersData]);

  const handleCheckbox = (name) => {
    setUpdates(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const handleLeaderCheckbox = (name) => {
    setLeaderUpdates(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const handleSelectAll = (val) => {
    const newUpdates = { ...updates };
    Object.keys(newUpdates).forEach(k => newUpdates[k] = val);
    setUpdates(newUpdates);
  };

  const parse12to24 = (t12) => {
    const match = String(t12).match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return "00:00";
    let [_, h, m, mod] = match;
    if (h === '12') h = '00';
    if (mod.toUpperCase() === 'PM') h = parseInt(h, 10) + 12;
    return `${String(h).padStart(2, '0')}:${m}`;
  };

  const mornStart = data?.settings?.Morning_Window_Start || "04:00 AM";
  const mornEnd = data?.settings?.Morning_Window_End || "11:00 AM";
  const eveStart = data?.settings?.Evening_Window_Start || "06:00 PM";
  const eveEnd = data?.settings?.Evening_Window_End || "11:00 PM";
  const isReportingAllowed = String(data?.settings?.Allow_Leader_Reporting ?? 'TRUE').trim().toUpperCase() !== 'FALSE';

  const now = new Date();
  const watOptions = { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hour12: false };
  const watTimeStr = new Intl.DateTimeFormat('en-GB', watOptions).format(now);
  
  const inMorn = watTimeStr >= parse12to24(mornStart) && watTimeStr <= parse12to24(mornEnd);
  const inEve = watTimeStr >= parse12to24(eveStart) && watTimeStr <= parse12to24(eveEnd);
  const isReportingWindow = inMorn || inEve;
  
  const closedMessage = `Reporting is closed. The daily windows are ${mornStart} - ${mornEnd} and ${eveStart} - ${eveEnd}.`;

  const handleSaveReport = async (generateReport = false) => {
    if (!isReportingAllowed) {
      showToast("Team leader reporting has been temporarily paused by the Global Administrator.", "error");
      return;
    }

    const isHistorical = selectedDay !== currentDay || data?.isArchive;
    if (!isHistorical && !isReportingWindow) {
      showToast(closedMessage, "error");
      return;
    }

    if (generateReport && !reflection && selectedDay === currentDay) {
      alert("Please paste the reflection scripture to generate the report.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leader_report',
          payload: {
            team,
            day: selectedDay,
            updates,
            leaderUpdates,
            reflection: selectedDay === currentDay ? reflection : undefined,
            currentDayNum: currentDayNum,
            evictionThreshold: data?.settings?.Eviction_Threshold || 5
          }
        })
      });
      if (!res.ok) {
        let errMessage = "Failed to save report";
        try { const errData = await res.json(); errMessage = errData.message || errData.error || errMessage; } catch(e) {}
        if (errMessage.includes('429') || errMessage.includes('Quota exceeded')) errMessage = "Server is busy (Code: 429). Please try again in a minute.";
        else if (errMessage.includes('Google API error')) errMessage = "Server Error (Code: 500). Please notify the admin.";
        throw new Error(errMessage);
      }
      
      const freshData = await loadData();
      
      if (generateReport) {
        generateWhatsappText(freshData);
      } else {
        showToast(`Saved updates for ${selectedDay.replace('_', ' ')} successfully!`);
      }
    } catch (e) {
      showToast(e.message || "Error saving data", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoster = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leader_update_roster',
          payload: { team, rosterUpdates }
        })
      });
      if (!res.ok) {
        let errMessage = "Failed to save roster";
        try { const errData = await res.json(); errMessage = errData.message || errData.error || errMessage; } catch(e) {}
        if (errMessage.includes('429') || errMessage.includes('Quota exceeded')) errMessage = "Server is busy (Code: 429). Please try again in a minute.";
        else if (errMessage.includes('Google API error')) errMessage = "Server Error (Code: 500). Please notify the admin.";
        throw new Error(errMessage);
      }
      showToast("Team roster successfully updated!");
      loadData();
    } catch (e) {
      showToast(e.message || "Error saving roster", "error");
    } finally {
      setSaving(false);
    }
  };

  const generateWhatsappText = (freshData = null) => {
    const useData = freshData || data || {};
    const allMembers = useData.trackerData || [];
    const activeMembers = allMembers.filter(m => String(m?.Status || '').trim().toLowerCase() === 'active');
    
    const numAssigned = allMembers.length;
    const numCommitted = activeMembers.length;
    const numDeclined = allMembers.filter(m => String(m?.Status || '').trim().toLowerCase() === 'declined').length;
    const numLeft = allMembers.filter(m => String(m?.Status || '').trim().toLowerCase() === 'left').length;
    const numEvicted = allMembers.filter(m => String(m?.Status || '').trim().toLowerCase() === 'evicted').length;

    const daysPerRound = 10;
    const totalDays = parseInt(useData.settings?.Total_Days || 0, 10);
    const currentRound = Math.floor(((currentDayNum || 1) - 1) / daysPerRound) + 1;
    const evictionThreshold = parseInt(useData.settings?.Eviction_Threshold || 5, 10);
    const currentRoundStart = Math.floor(((currentDayNum || 1) - 1) / daysPerRound) * daysPerRound + 1;
    const currentRoundEnd = currentRoundStart + daysPerRound - 1;
    const evictionTargetDay = currentRoundStart + evictionThreshold - 1;
    const noNextRound = totalDays > 0 && (currentDayNum || 1) >= totalDays;
    
    // Previous rounds formatting
    let previousRoundsStr = "";
    if (currentRound > 1) {
      let prevRoundTexts = [];
      const startRound = Math.max(1, currentRound - 1);
      for (let r = startRound; r < currentRound; r++) {
        let roundIsComplete = true;
        let pastRoundBreakdown = [];
        const endDay = r * daysPerRound;
        const startDay = endDay - 4;
        
        for (let d = startDay; d <= endDay; d++) {
          const dayCol = `Day_${d}`;
          let completedCount = 0;
          activeMembers.forEach(m => {
            if (String(m?.[dayCol] || '').toUpperCase() === 'TRUE') completedCount++;
          });
          pastRoundBreakdown.push(`- Day ${d}: ${completedCount.toString().padStart(2,'0')}/${numCommitted.toString().padStart(2,'0')}`);
          if (completedCount < numCommitted) roundIsComplete = false;
        }
        
        if (roundIsComplete) {
           prevRoundTexts.push(`   *ROUND ${r} ✅*\\n- Completed ✅`);
        } else {
           prevRoundTexts.push(`   *ROUND ${r}*\\n${pastRoundBreakdown.join('\\n')}`);
        }
      }
      previousRoundsStr = prevRoundTexts.join('\\n\\n') + '\\n\\n';
    }

    // Current round breakdown
    let currentRoundBreakdownList = [];
    for (let d = currentRoundStart; d <= (currentDayNum || 1); d++) {
      const dayCol = `Day_${d}`;
      let completedCount = 0;
      activeMembers.forEach(m => {
        const memberName = String(m?.Member_Name || '').trim();
        const val = (d === currentDayNum && selectedDay === currentDay) ? (updates && updates[memberName]) : (String(m?.[dayCol] || '').toUpperCase() === 'TRUE');
        if (val) completedCount++;
      });
      currentRoundBreakdownList.push(`- Day ${d}: ${completedCount.toString().padStart(2,'0')}/${numCommitted.toString().padStart(2,'0')}`);
    }
    const roundBreakdownStr = currentRoundBreakdownList.join('\\n');

    // Missed days
    let yetToUpdate = [];
    let upToDate = [];
    let evictionList = [];
    
    const daysLeftInRound = (currentRoundStart + daysPerRound - 1) - (currentDayNum || 1);
    const showEvictionList = daysLeftInRound <= 3; // The last 4 days of the round

    activeMembers.forEach(m => {
      let missedDays = [];
      const memberName = String(m?.Member_Name || '').trim();
      let lastCompletedDay = 0;
      
      for (let i = 1; i <= (currentDayNum || 1); i++) {
        const dStr = `Day_${i}`;
        const val = (i === currentDayNum && selectedDay === currentDay) ? (updates && updates[memberName]) : (String(m?.[dStr] || '').toUpperCase() === 'TRUE');
        if (!val) {
          missedDays.push(i);
        } else {
          lastCompletedDay = i;
        }
      }
      
      // How many days behind the current day they are (not projected to round end)
      const daysBehind = (currentDayNum || 1) - lastCompletedDay;
      
      const memberNameStr = memberName || 'Member';
      if (missedDays.length > 0) {
        const daysStr = missedDays.length === 1 ? `Day ${missedDays[0]}` : `Day ${missedDays[0]} - ${missedDays[missedDays.length - 1]}`;
        yetToUpdate.push(`* @${memberNameStr} (${daysStr})`);
        
        // Target milestone day for eviction in current round (e.g. Day 5 in Round 1, Day 15 in Round 2, Day 25 in Round 3)
        const hasCompletedTargetDay = lastCompletedDay >= evictionTargetDay && !missedDays.includes(evictionTargetDay);
        if (showEvictionList && !hasCompletedTargetDay) {
           const behindCount = daysBehind > 0 ? daysBehind : missedDays.length;
           const dayWord = behindCount === 1 ? "day" : "days";
           evictionList.push(`* @${memberNameStr} (${behindCount} ${dayWord} behind)`);
        }
      } else {
        upToDate.push(`* @${memberNameStr}`);
      }
    });

    const yetToUpdateStr = yetToUpdate.length ? yetToUpdate.join('\\n') : "- None 🎉";
    const upToDateStr = upToDate.length ? upToDate.join('\\n') : "- None";
    
    let evictionSection = "";
    if (showEvictionList) {
       const evictStr = evictionList.length ? evictionList.join('\\n') : "- None 🎉";
       evictionSection = `\\n\\n*Eviction List 🚨🚨🚨*\\n_(Members who have not completed Day ${evictionTargetDay}. ${noNextRound ? 'Challenge complete — no next round.' : 'Eviction takes effect next round!'})_\\n${evictStr}`;
    }

    const challengeHeader = String(useData.settings?.Challenge_Name || "ECCF BIBLE READING CHALLENGE").toUpperCase();
    const reflectionText = reflection || "'Thy word is a lamp unto my feet, and a light unto my path.' - Ps. 119:105";
    const text = `*${challengeHeader}*\n\n*Daily Reading Report*\n\n*${formatTeamUpper(team)}*\n\n*Team Status Update*\n- *Number Assigned*: ${numAssigned.toString().padStart(2,'0')}\n- *Number Committed*: ${numCommitted.toString().padStart(2,'0')}\n- *Number Declined*: ${numDeclined.toString().padStart(2,'0')}\n- *Number Left*: ${numLeft.toString().padStart(2,'0')}\n- *Number Evicted*: ${numEvicted.toString().padStart(2,'0')}\n- *Number Settled*: ${numCommitted.toString().padStart(2,'0')}\n\n*Bible Reading Team Report 📃*\n\n${previousRoundsStr}   *ROUND ${currentRound} ✅*\n${roundBreakdownStr}\n\n*YET TO UPDATE 🤲✨*\n${yetToUpdateStr}\n\n*UP-TO-DATE 🤩🚀*\n${upToDateStr}${evictionSection}\n\n*REFLECTION*\n*${reflectionText}*`;
    setReportText(text.replace(/\\n/g, '\n'));
    setReportVisible(true);
  };

  const handleEnsureReportPreview = useCallback(() => {
    try {
      if (!reportText) {
        generateWhatsappText();
      }
    } catch (err) {
      console.error("Error generating report preview for tour:", err);
    }
  }, [reportText, data, currentDayNum, reflection, team, updates, selectedDay, currentDay]);

  const allMembers = useMemo(() => data?.trackerData || [], [data?.trackerData]);
  const activeMembers = useMemo(() => 
    allMembers.filter(m => String(m.Status || '').trim().toLowerCase() === 'active'),
    [allMembers]
  );

  const effectiveRound = quizRoundFilter !== "All" ? quizRoundFilter : (quizData.settings?.activeRound || "Round 1");

  const filteredQuizResults = useMemo(() => {
    return (quizData.results || []).filter(r => {
      if (quizRoundFilter !== "All") {
        if (String(r.round || '').trim().toLowerCase() !== String(quizRoundFilter).trim().toLowerCase()) {
          return false;
        }
      }
      if (quizSearch.trim()) {
        const q = quizSearch.toLowerCase().trim();
        const nameMatches = String(r.fullName || '').toLowerCase().includes(q);
        const phoneMatches = String(r.whatsApp || '').includes(q);
        if (!nameMatches && !phoneMatches) return false;
      }
      return true;
    });
  }, [quizData.results, quizRoundFilter, quizSearch]);

  const activeQuizRoster = useMemo(() => {
    const list = [...activeMembers];
    const seenPhones = new Set(list.map(m => cleanPhone(m.WhatsApp_Number || m.Whatsapp_Number || m.Phone || m.WhatsApp)).filter(Boolean));
    const seenNames = new Set(list.map(m => cleanName(m.Member_Name)).filter(Boolean));

    if (data?.leadersData && Array.isArray(data.leadersData)) {
      data.leadersData.forEach((l, idx) => {
        const lStatus = String(l.Status || 'Active').trim().toLowerCase();
        if (lStatus !== 'active') return;
        const name = String(l['Team Leader'] || l.Name || l.Member_Name || '').trim();
        const phone = String(l.Leader_Phone || l.Phone || '').trim();
        const rawRole = String(l.Role || l.Position || '').toLowerCase();
        const role = rawRole.includes('asst') || rawRole.includes('assistant') || idx > 0 ? 'Assistant Leader' : 'Team Leader';

        const pClean = cleanPhone(phone);
        const nClean = cleanName(name);
        if ((!pClean || !seenPhones.has(pClean)) && (!nClean || !seenNames.has(nClean))) {
          list.push({
            Member_Name: name,
            WhatsApp_Number: phone,
            Phone: phone,
            Status: 'Active',
            isLeader: true,
            role: role
          });
          if (pClean) seenPhones.add(pClean);
          if (nClean) seenNames.add(nClean);
        }
      });
    }
    return list;
  }, [activeMembers, data?.leadersData, cleanPhone, cleanName]);

  const pendingQuizMembers = useMemo(() => {
    const roundResults = (quizData.results || []).filter(r => 
      effectiveRound === 'All' || String(r.round || '').trim().toLowerCase() === String(effectiveRound).trim().toLowerCase()
    );
    return activeQuizRoster.filter(m => {
      const p = m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m.Phone || m.Phone_Number;
      const n = m.Member_Name;
      const hasSubmitted = roundResults.some(r => isPhoneMatch(r.whatsApp, p) || isNameMatch(r.fullName, n));
      if (hasSubmitted) return false;
      if (quizSearch.trim()) {
        const q = quizSearch.toLowerCase().trim();
        const nameMatches = String(m.Member_Name || '').toLowerCase().includes(q);
        const phoneMatches = String(p || '').includes(q);
        if (!nameMatches && !phoneMatches) return false;
      }
      return true;
    });
  }, [activeQuizRoster, quizData.results, effectiveRound, quizSearch]);

  const filteredAllMembers = useMemo(() => {
    return activeQuizRoster.filter(m => {
      if (quizSearch.trim()) {
        const q = quizSearch.toLowerCase().trim();
        const p = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m.Phone || m.Phone_Number || '');
        const nameMatches = String(m.Member_Name || '').toLowerCase().includes(q);
        const phoneMatches = p.includes(q);
        if (!nameMatches && !phoneMatches) return false;
      }
      return true;
    });
  }, [activeQuizRoster, quizSearch]);

  const quizStats = useMemo(() => {
    const count = filteredQuizResults.length;
    const totalPossible = activeQuizRoster.length;
    const avgScore = count > 0 
      ? (filteredQuizResults.reduce((acc, r) => acc + (r.score || 0), 0) / count).toFixed(1) 
      : 0;
    const avgTotalQ = count > 0 
      ? Math.round(filteredQuizResults.reduce((acc, r) => acc + (r.totalQuestions || 0), 0) / count) 
      : 10;
    const avgPct = count > 0 
      ? Math.round(filteredQuizResults.reduce((acc, r) => acc + (r.percentage || 0), 0) / count) 
      : 0;
    const topScore = count > 0 
      ? Math.max(...filteredQuizResults.map(r => r.score || 0)) 
      : 0;
    const completionPct = totalPossible > 0 ? Math.round((count / totalPossible) * 100) : 0;

    return {
      count,
      totalPossible,
      avgScore,
      avgTotalQ,
      avgPct,
      topScore,
      completionPct
    };
  }, [filteredQuizResults, activeQuizRoster]);

  const handleCopyQuizBroadcast = () => {
    const roundSubmissions = (quizData.results || []).filter(r => 
      String(r.round || '').trim().toLowerCase() === String(effectiveRound).trim().toLowerCase()
    );

    const totalAssigned = activeQuizRoster.length;
    const totalSub = roundSubmissions.length;
    const avg = totalSub > 0 ? (roundSubmissions.reduce((a, b) => a + (b.score || 0), 0) / totalSub).toFixed(1) : "0";
    const maxScore = totalSub > 0 ? Math.max(...roundSubmissions.map(r => r.score || 0)) : 0;
    const maxQ = roundSubmissions[0]?.totalQuestions || 10;

    let submittedText = "";
    if (roundSubmissions.length > 0) {
      submittedText = roundSubmissions.map(r => {
        const star = r.percentage >= 90 ? "🌟" : r.percentage >= 70 ? "👏" : "✨";
        return `• @${r.fullName}: ${r.score}/${r.totalQuestions} (${r.percentage}%) ${star}`;
      }).join("\n");
    } else {
      submittedText = "- No submissions yet";
    }

    const unsubmitted = activeQuizRoster.filter(m => {
      const p = m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m.Phone || m.Phone_Number;
      const n = m.Member_Name;
      return !roundSubmissions.some(r => isPhoneMatch(r.whatsApp, p) || isNameMatch(r.fullName, n));
    });

    let pendingText = "";
    if (unsubmitted.length > 0) {
      pendingText = unsubmitted.map(m => `• @${m.Member_Name}`).join("\n");
    } else {
      pendingText = "- All members completed! 🎉";
    }

    const quizUrl = typeof window !== 'undefined' ? `${window.location.origin}/quiz` : '/quiz';

    const message = `*ECCF Bible Reading Challenge Tracker*
*DAILY QUIZ REPORT — ${formatTeamUpper(team)}* 🏆

*Target Round*: *${effectiveRound}*
*Submissions*: ${totalSub}/${totalAssigned} Members (${totalAssigned > 0 ? Math.round((totalSub/totalAssigned)*100) : 0}%)
*Team Average Score*: ${avg}/${maxQ}
*Top Score*: ${maxScore}/${maxQ}

*SUBMITTED CANDIDATES & SCORES 📝*
${submittedText}

*YET TO SUBMIT ⏳*
${pendingText}

🔗 *Take Quiz Here*: ${quizUrl}`;

    if (typeof window !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(message);
      setQuizBroadcastCopied(true);
      showToast("Quiz report copied for WhatsApp!");
      setTimeout(() => setQuizBroadcastCopied(false), 2500);
    }
  };

  const leaderInfo = useMemo(() => {
    if (!data?.leadersData || data.leadersData.length === 0) return { lName: '', aName: '' };
    const leaderRow = data.leadersData.find(l => {
      const r = String(l.Role || '').toLowerCase();
      return !r.includes('asst') && !r.includes('assistant');
    }) || data.leadersData[0];
    const asstRow = data.leadersData.find(l => {
      const r = String(l.Role || '').toLowerCase();
      return r.includes('asst') || r.includes('assistant');
    }) || (data.leadersData.length > 1 ? data.leadersData[1] : null);

    const lName = leaderRow?.['Team Leader'] || leaderRow?.Member_Name || leaderRow?.Name || '';
    const aName = asstRow?.['Team Leader'] || asstRow?.Member_Name || asstRow?.Name || leaderRow?.Assistant || leaderRow?.['Assistant Leader'] || '';
    return { lName, aName };
  }, [data?.leadersData]);

  if (loading && !data) return <div className="loader-container"><div className="spinner"></div><p>Loading Team Dashboard...</p></div>;

  return (
    <div className="container">
      {toast.show && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <span className="toast-icon">
              {toast.type === 'error' ? '✖' : '✔'}
            </span>
            <span className="toast-message">{toast.message}</span>
          </div>
        </div>
      )}
      <div className="tracker-header-wrap">
        <div className="tracker-header-brand-bar">
          <div className="tracker-header-title">
            <img src="/eccfbrclogo_square.png" alt="ECCF Logo" />
            <div className="tracker-team-header-info">
              <div className="tracker-team-title-row">
                <h1 className="tracker-team-heading">{formatTeamName(team)}</h1>
                {/* Desktop: Full Challenge Edition Name */}
                {data?.settings?.Challenge_Edition && (
                  <span className="tracker-edition-badge desktop-only">
                    {data.settings.Challenge_Edition}
                  </span>
                )}
                {/* Mobile: Sleek compact Live badge */}
                <span className="tracker-edition-badge-compact mobile-only">
                  <span className="tracker-pulse-dot dot-open" />
                  <span>Live</span>
                </span>
              </div>

              {/* Desktop only: full leader and assistant names */}
              {leaderInfo.lName && (
                <div className="tracker-team-meta-row desktop-only">
                  <span className="tracker-leaders-text">
                    Leader: <strong style={{ color: 'var(--text-primary)' }}>{leaderInfo.lName}</strong>
                    {leaderInfo.aName && leaderInfo.aName.toLowerCase() !== 'n/a' && (
                      <span> &bull; Asst: <strong style={{ color: 'var(--text-primary)' }}>{leaderInfo.aName}</strong></span>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

        </div>

        <div className="tracker-header-actions leader-header-actions" data-tour="leader-header-actions">
          {/* Push Reminders */}
          <button 
            onClick={() => setShowReminderModal(true)} 
            title="Daily Push Reminders"
            className="tracker-btn-icon"
            aria-label="Push Reminders"
          >
            <Bell size={16} style={{ color: '#F59E0B' }} />
          </button>

          {/* Refresh Data */}
          <button 
            onClick={() => loadData(true)} 
            disabled={loading} 
            title="Refresh Data"
            className="tracker-btn-icon"
            style={{ opacity: loading ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
          >
            <RefreshCw size={16} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          </button>

          {/* Guide & Tools Menu */}
          <div style={{ position: 'relative' }} ref={toolsMenuRef}>
            <button
              onClick={() => setShowToolsMenu(v => !v)}
              title="Leader Guide & Tools"
              className={`tracker-btn-icon tracker-btn-menu-trigger ${showToolsMenu ? 'active' : ''}`}
              aria-label="Leader Menu"
              aria-expanded={showToolsMenu}
            >
              <MoreVertical size={17} />
            </button>

            {showToolsMenu && (
              <>
                <div className="tracker-menu-backdrop mobile-only" onClick={() => setShowToolsMenu(false)} />
                <div className="tracker-dropdown-menu">
                  <div className="tracker-sheet-handle mobile-only" />

                  {/* Team & Challenge Details in Tools Menu */}
                  <div className="tracker-dropdown-header">Team & Challenge</div>
                  <div className="tracker-dropdown-info-card">
                    <div className="tracker-dropdown-info-team">{formatTeamName(team)}</div>
                    {data?.settings?.Challenge_Edition && (
                      <div className="tracker-dropdown-info-edition">{data.settings.Challenge_Edition}</div>
                    )}
                    {leaderInfo.lName && (
                      <div className="tracker-dropdown-info-leaders">
                        Leader: <strong>{leaderInfo.lName}</strong>
                        {leaderInfo.aName && leaderInfo.aName.toLowerCase() !== 'n/a' && (
                          <span> • Asst: <strong>{leaderInfo.aName}</strong></span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="tracker-dropdown-divider" />
                  <div className="tracker-dropdown-header">Leader Resources</div>

                  <button
                    data-tour="guide-btn"
                    onClick={() => {
                      setShowToolsMenu(false);
                      setGuideInitialTab("workflow");
                      setShowGuideModal(true);
                    }}
                    className="tracker-dropdown-item"
                  >
                    <HelpCircle size={15} style={{ color: '#38BDF8' }} />
                    <span>Leader Handbook & Guide</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowToolsMenu(false);
                      setSelectedDay(currentDay);
                      setShowSpotlightTour(true);
                    }}
                    className="tracker-dropdown-item"
                  >
                    <Compass size={15} style={{ color: '#38BDF8' }} />
                    <span>Interactive Walkthrough</span>
                  </button>

                  <a
                    href="/quiz"
                    className="tracker-dropdown-item"
                    style={{ textDecoration: 'none' }}
                    onClick={() => setShowToolsMenu(false)}
                  >
                    <Trophy size={15} style={{ color: '#60A5FA' }} />
                    <span>Bible Reading Quiz Hub</span>
                  </a>

                  <button
                    onClick={() => {
                      setShowToolsMenu(false);
                      setShowReminderModal(true);
                    }}
                    className="tracker-dropdown-item"
                  >
                    <Bell size={15} style={{ color: '#F59E0B' }} />
                    <span>Push Notification Reminders</span>
                  </button>

                  <div className="tracker-dropdown-divider" />

                  <div className="tracker-dropdown-item-wrap">
                    <InstallPwaButton />
                  </div>

                  <button
                    onClick={() => { setShowToolsMenu(false); onLogout(); }}
                    className="tracker-dropdown-item tracker-dropdown-item-danger"
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>

                  <button
                    onClick={() => setShowToolsMenu(false)}
                    className="tracker-sheet-close-btn mobile-only"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="tracker-tabs-bar leader-tabs-bar">
        <button 
          className={`tracker-tab-pill ${activeTab === 'report' ? 'active' : ''}`} 
          onClick={(e) => {
            setActiveTab('report');
            e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }}
        >
          <FileText size={15} /> <span>Report</span>
        </button>
        <button 
          data-tour="roster-tab"
          className={`tracker-tab-pill ${activeTab === 'roster' ? 'active' : ''}`} 
          onClick={(e) => {
            setActiveTab('roster');
            e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }}
        >
          <Users size={15} /> <span>Roster</span>
        </button>
        <button 
          data-tour="quiz-tab"
          className={`tracker-tab-pill ${activeTab === 'quiz' ? 'active' : ''}`} 
          onClick={(e) => {
            setActiveTab('quiz');
            e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }}
        >
          <Trophy size={15} /> <span>Quiz</span>
        </button>
      </div>

      {activeTab === 'report' && (
        <div className="mark-updates-container">
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.35rem', fontWeight: '800', margin: 0, color: 'var(--text-primary)' }}>
                  Mark Daily Updates for Your Team
                </h3>
                <button 
                  type="button"
                  data-tour="reporting-windows"
                  onClick={() => {
                    setGuideInitialTab("windows");
                    setShowGuideModal(true);
                  }}
                  className={`tracker-window-indicator ${isReportingWindow ? 'open' : 'closed'}`}
                  title={`Daily Reporting Windows: Morning (${mornStart} - ${mornEnd}) | Evening (${eveStart} - ${eveEnd}) WAT. Click to view schedule.`}
                >
                  <span className={`tracker-pulse-dot ${isReportingWindow ? 'dot-open' : 'dot-closed'}`} />
                  <span className="tracker-window-text">
                    {isReportingWindow ? 'Live Reporting Open' : 'Reporting Window Closed'}
                  </span>
                  <span className="tracker-window-hint">
                    ({isReportingWindow ? `until ${mornEnd}` : `reopens ${eveStart}`})
                  </span>
                </button>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                Tap each member's card to record daily reading progress for any day.
              </p>
            </div>
            {(isReadingCompleted || data?.isArchive) && (
              <button 
                onClick={handleDownloadTeamPdf}
                disabled={pdfGenerating}
                title="Download Official Team PDF Report"
                className="tracker-btn-icon"
                style={{ 
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: 'var(--success)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  width: 'auto',
                  height: 'auto',
                  minWidth: 'auto',
                  padding: '0.5rem 0.9rem',
                  gap: '0.45rem',
                  borderRadius: '0.55rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: pdfGenerating ? 'not-allowed' : 'pointer'
                }}
              >
                <FileDown size={16} />
                <span>{pdfGenerating ? 'Generating PDF...' : 'Download Team PDF Report'}</span>
              </button>
            )}
          </div>
          
          {/* Modern Date Stepper Card */}
          <div className="tracker-date-card" data-tour="date-stepper">
            <button 
              onClick={() => {
                const currentNum = parseInt(selectedDay.split('_')[1]);
                if (currentNum > 1) setSelectedDay(`Day_${currentNum - 1}`);
              }}
              disabled={parseInt(selectedDay.split('_')[1] || "1") <= 1}
              className="tracker-stepper-btn"
              title="Previous Day"
            >
              <ChevronLeft size={20} />
            </button>
            
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: '800' }}>
                Updating
              </span>
              <span style={{ fontSize: '1.5rem', fontWeight: '900', lineHeight: '1.1', color: '#F9FAFB', letterSpacing: '0.5px' }}>
                {selectedDay.replace('_', ' ')}
              </span>
              <button 
                onClick={() => selectedDay !== currentDay && setSelectedDay(currentDay)} 
                title={selectedDay === currentDay ? "Already viewing today" : "Jump to Today"} 
                className="tracker-today-btn"
                style={{ 
                  background: selectedDay === currentDay ? 'rgba(255,255,255,0.06)' : 'var(--accent-light)', 
                  border: `1px solid ${selectedDay === currentDay ? 'var(--border-light)' : 'var(--accent)'}`, 
                  color: selectedDay === currentDay ? 'var(--text-secondary)' : 'var(--accent-hover)', 
                  cursor: selectedDay === currentDay ? 'default' : 'pointer'
                }}
              >
                <CalendarDays size={13} /> {selectedDay === currentDay ? "Today" : "Jump to Today"}
              </button>
            </div>

            <button 
              onClick={() => {
                const currentNum = parseInt(selectedDay.split('_')[1]);
                if (currentNum < currentDayNum) setSelectedDay(`Day_${currentNum + 1}`);
              }}
              disabled={selectedDay === currentDay}
              className="tracker-stepper-btn"
              title="Next Day"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          {/* Team Leadership Daily Reading Ticks */}
          {leadershipTiles.length > 0 && (
            <div style={{ marginBottom: '1.25rem' }} data-tour="leadership-tiles">
              <div style={{ fontSize: '0.78rem', fontWeight: '800', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.45rem' }}>
                Team Leadership
              </div>
              <div className="tracker-check-grid" style={{ marginBottom: 0 }}>
                {leadershipTiles.map(item => {
                  const isChecked = !!leaderUpdates[item.name];

                  return (
                    <div
                      key={item.name}
                      onClick={() => handleLeaderCheckbox(item.name)}
                      className={`tracker-check-tile ${isChecked ? 'active' : ''}`}
                    >
                      <div className="tracker-tile-checkbox">
                        {isChecked && <Check size={14} strokeWidth={3} />}
                      </div>
                      <div className="tracker-tile-info">
                        <span className="tracker-tile-name">{item.name}</span>
                        <span style={{ fontSize: '0.76rem', color: isChecked ? '#93C5FD' : 'var(--text-secondary)', fontWeight: '600' }}>
                          {item.role}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            {/* Search Bar */}
            <div className="tracker-search-wrap" data-tour="search-bar">
              <Search className="search-icon" size={16} />
              <input 
                type="text" 
                placeholder="Search team members by name..." 
                value={memberSearchQuery} 
                onChange={e => setMemberSearchQuery(e.target.value)}
                className="tracker-search-input"
              />
              {memberSearchQuery && (
                <button
                  onClick={() => setMemberSearchQuery("")}
                  style={{
                    position: 'absolute',
                    right: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Toolbar with Counter & Select All */}
            {(() => {
              const filteredMembers = activeMembers.filter(m => {
                const name = String(m.Member_Name || '').trim();
                return name.toLowerCase().includes(memberSearchQuery.toLowerCase());
              });
              const checkedCount = filteredMembers.filter(m => updates[String(m.Member_Name || '').trim()]).length;
              const allSelected = filteredMembers.length > 0 && checkedCount === filteredMembers.length;
              const percent = filteredMembers.length > 0 ? Math.round((checkedCount / filteredMembers.length) * 100) : 0;

              return (
                <div className="tracker-toolbar">
                  <span className="tracker-counter-badge">
                    <CheckCheck size={14} color="#38BDF8" />
                    <span><strong>{checkedCount}</strong> of <strong>{filteredMembers.length}</strong> Completed ({percent}%)</span>
                  </span>

                  <button 
                    onClick={() => {
                      const newUpdates = { ...updates };
                      filteredMembers.forEach(m => {
                        newUpdates[String(m.Member_Name || '').trim()] = !allSelected;
                      });
                      setUpdates(newUpdates);
                    }} 
                    className="tracker-select-all-btn"
                  >
                    {allSelected ? '✕ Deselect All' : '✓ Select All'}
                  </button>
                </div>
              );
            })()}

            {/* Grid of Member Touch Tiles */}
            {(() => {
              const filteredMembers = activeMembers.filter(m => {
                const name = String(m.Member_Name || '').trim();
                const phone = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m['WhatsApp Number'] || m['Whatsapp Number'] || m.Phone || m.Phone_Number || m['Phone Number'] || '').trim();
                return name.toLowerCase().includes(memberSearchQuery.toLowerCase()) || phone.includes(memberSearchQuery);
              });

              if (filteredMembers.length === 0) {
                return (
                  <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--surface-secondary)', borderRadius: '0.65rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                    <p style={{ margin: 0, fontWeight: '600' }}>
                      {activeMembers.length === 0 ? "No active members registered in this team." : `No members found matching "${memberSearchQuery}"`}
                    </p>
                  </div>
                );
              }

              return (
                <div className="tracker-check-grid" data-tour="member-tiles">
                  {filteredMembers.map(m => {
                    const nameTrimmed = String(m.Member_Name || '').trim();
                    const isChecked = !!updates[nameTrimmed];
                    const phone = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m['WhatsApp Number'] || m['Whatsapp Number'] || m.Phone || m.Phone_Number || m['Phone Number'] || '').trim();

                    return (
                      <div 
                        key={nameTrimmed} 
                        onClick={() => handleCheckbox(nameTrimmed)}
                        className={`tracker-check-tile ${isChecked ? 'active' : ''}`}
                      >
                        <div className="tracker-tile-checkbox">
                          {isChecked && <Check size={14} strokeWidth={3} />}
                        </div>
                        <div className="tracker-tile-info">
                          <span className="tracker-tile-name">{nameTrimmed}</span>
                          {phone && (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: '500', display: 'block' }}>
                              {phone}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Daily Reflection Scripture Box */}
            {selectedDay === currentDay && (
              <div className="tracker-scripture-box" data-tour="reflection-box">
                <div className="tracker-scripture-header">
                  <BookOpen size={16} color="#818CF8" />
                  <span>Daily Reflection Scripture (Auto-saved for reuse):</span>
                </div>
                <textarea 
                  className="tracker-scripture-textarea" 
                  rows="3" 
                  value={reflection} 
                  onChange={e => setReflection(e.target.value)}
                  placeholder="'For the word of God is living and powerful, and sharper than any two-edged sword...' Heb. 4:12"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
              {(() => {
                const isHistorical = selectedDay !== currentDay || data?.isArchive;
                const canSave = (isHistorical || isReportingWindow) && isReportingAllowed;

                return (
                  <>
                    {!isReportingAllowed && (
                      <div style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#FCA5A5', padding: '0.75rem 1rem', borderRadius: '0.65rem', marginBottom: '0.5rem', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Lock size={18} color="#F87171" style={{ flexShrink: 0 }} />
                        <span>Team Leader reporting has been temporarily paused by the Global Administrator. You cannot submit or save updates at this time.</span>
                      </div>
                    )}

                    {isReportingAllowed && !canSave && (
                      <div style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#FCA5A5', padding: '0.75rem 1rem', borderRadius: '0.65rem', marginBottom: '0.5rem', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span>⚠️</span>
                        <span>{closedMessage} You cannot submit today's live updates at this time.</span>
                      </div>
                    )}

                    <button 
                      data-tour="save-btn"
                      onClick={() => handleSaveReport(false)} 
                      disabled={saving || !canSave} 
                      className="tracker-btn-save"
                      title={!isReportingAllowed ? "Reporting deactivated by Global Admin" : !canSave ? "Reporting window closed" : `Save ${selectedDay.replace('_', ' ')} updates`}
                      style={{ opacity: (saving || !canSave) ? 0.5 : 1, cursor: (saving || !canSave) ? 'not-allowed' : 'pointer' }}
                    >
                      <span>
                        {saving ? 'Saving...' : !isReportingAllowed ? '🔒 Reporting Paused by Admin' : `💾 Save ${selectedDay.replace('_', ' ')} Updates`}
                      </span>
                    </button>
                    
                    {selectedDay === currentDay && (
                      <button 
                        data-tour="report-btn"
                        onClick={() => handleSaveReport(true)} 
                        disabled={saving || !canSave} 
                        className="tracker-btn-report"
                        title={!isReportingAllowed ? "Reporting deactivated by Global Admin" : !canSave ? "Reporting window closed" : "Generate WhatsApp Report"}
                        style={{ opacity: (saving || !canSave) ? 0.5 : 1, cursor: (saving || !canSave) ? 'not-allowed' : 'pointer' }}
                      >
                        <span>📋 Generate WhatsApp Report</span>
                      </button>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {reportText && (
            <div ref={reportRef} data-tour="report-preview" className="card mt-4">
              <div style={{ padding: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: reportVisible ? '0.75rem' : 0 }}>
                  <h3 style={{ margin: 0 }}>📱 Copy Your Daily Report</h3>
                  <button
                    onClick={() => setReportVisible(v => !v)}
                    style={{
                      background: 'none',
                      border: '1px solid var(--border-light)',
                      borderRadius: '0.4rem',
                      color: 'var(--text-secondary)',
                      fontSize: '0.78rem',
                      padding: '0.25rem 0.65rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {reportVisible ? '▲ Hide' : '▼ Show'}
                  </button>
                </div>
                {reportVisible && (
                  <>
                    <pre style={{ background: 'var(--surface-secondary)', padding: '1rem', borderRadius: '0.5rem', overflowX: 'auto', whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>
                      {reportText}
                    </pre>
                    <button 
                      data-tour="copy-report-btn"
                      className="btn-primary mt-2" 
                      onClick={() => { navigator.clipboard.writeText(reportText); showToast("Copied to clipboard!"); }}
                    >
                      Copy to Clipboard
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'roster' && (
        <div className="card">
          <h3 className="mb-2">Manage Team Roster</h3>
          <p className="label mb-3">Update a member's status if they have left the group chat or declined the challenge. Changes made here will automatically update your active checklist and WhatsApp report.</p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {allMembers.map(m => {
                  const trimmedName = String(m.Member_Name || '').trim();
                  // rosterUpdates is always synced from server on every loadData(),
                  // so it is the authoritative status. m.Status is a safety fallback only.
                  const currentStatus = rosterUpdates[trimmedName] ?? String(m.Status || 'Active').trim();
                  
                  let statusColor = "var(--text-primary)";
                  let statusBg = "var(--surface)";
                  let statusBorder = "var(--border-light)";
                  
                  if (currentStatus === "Active") {
                    statusColor = "var(--success)";
                    statusBorder = "var(--success)";
                    statusBg = "rgba(33, 195, 84, 0.1)";
                  } else if (currentStatus === "Evicted") {
                    statusColor = "var(--error)";
                    statusBorder = "var(--error)";
                    statusBg = "rgba(255, 43, 43, 0.1)";
                  } else if (currentStatus === "Left" || currentStatus === "Declined") {
                    statusColor = "var(--warning)";
                    statusBorder = "var(--warning)";
                    statusBg = "rgba(255, 183, 3, 0.1)";
                  }

                  return (
                    <div key={trimmedName} style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      background: 'var(--surface-secondary)', 
                      padding: '0.75rem 1rem', 
                      borderRadius: '0.5rem',
                      borderLeft: `4px solid ${statusBorder}`,
                      gap: '1rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                        <div style={{ 
                          width: '32px', height: '32px', borderRadius: '50%', 
                          backgroundColor: 'var(--surface)', display: 'flex', 
                          justifyContent: 'center', alignItems: 'center', 
                          fontWeight: 'bold', color: 'var(--accent)', flexShrink: 0
                        }}>
                           {m.Member_Name.trim().charAt(0).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontSize: '0.95rem', fontWeight: '600', lineHeight: '1.2', display: 'block', wordBreak: 'break-word' }}>{trimmedName}</span>
                          {(() => {
                            const phone = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m['WhatsApp Number'] || m['Whatsapp Number'] || m.Phone || m.Phone_Number || m['Phone Number'] || '').trim();
                            if (!phone) return null;
                            return (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: '500', display: 'block', marginTop: '0.15rem' }}>
                                {phone}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                      <select 
                        className="input-field" 
                        style={{ 
                          width: '95px', 
                          flexShrink: 0,
                          marginBottom: 0, 
                          padding: '0.4rem 0.2rem',
                          color: statusColor,
                          backgroundColor: statusBg,
                          border: `1px solid ${statusBorder}`,
                          fontWeight: '600',
                          cursor: 'pointer',
                          textAlign: 'center',
                          fontSize: '0.85rem'
                        }} 
                        value={currentStatus}
                        onChange={(e) => setRosterUpdates(prev => ({ ...prev, [trimmedName]: e.target.value }))}
                      >
                        <option value="Active" style={{ color: 'var(--text-primary)', background: 'var(--surface)' }}>Active</option>
                        <option value="Evicted" style={{ color: 'var(--text-primary)', background: 'var(--surface)' }}>Evicted</option>
                        <option value="Left" style={{ color: 'var(--text-primary)', background: 'var(--surface)' }}>Left</option>
                        <option value="Declined" style={{ color: 'var(--text-primary)', background: 'var(--surface)' }}>Declined</option>
                      </select>
                    </div>
                  );
                })}
              </div>
              <button onClick={handleSaveRoster} disabled={saving} style={{ marginTop: '1rem', backgroundColor: 'var(--accent)', color: '#ffffff', border: 'none', fontWeight: 'bold', padding: '0.75rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.2)', fontSize: '1rem', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, transition: 'all 0.2s ease', width: '100%' }}>{saving ? 'Saving...' : '💾 Save Roster Updates'}</button>
        </div>
      )}

      {activeTab === 'quiz' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Top Card: Quiz Link & Sharing Bar */}
          <div className="card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  flexShrink: 0
                }}>
                  <Trophy size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700' }}>{formatTeamName(team)} Quiz Hub</h3>
                  <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    Track member submissions, monitor scores, and share the quiz link
                  </p>
                </div>
              </div>

              {/* Quiz Active Status Pill */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                {quizData.settings?.isLive ? (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.35rem 0.8rem',
                    borderRadius: '9999px',
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    color: '#34D399',
                    fontSize: '0.82rem',
                    fontWeight: '700'
                  }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#34D399', boxShadow: '0 0 8px #34D399' }} />
                    Live: {quizData.settings?.activeRound || "Active Round"}
                  </span>
                ) : (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.35rem 0.8rem',
                    borderRadius: '9999px',
                    backgroundColor: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    color: '#FBBF24',
                    fontSize: '0.82rem',
                    fontWeight: '700'
                  }}>
                    <Lock size={12} />
                    Quiz Coming Soon
                  </span>
                )}
              </div>
            </div>

            {/* Direct URL Box */}
            <div style={{
              backgroundColor: 'var(--surface-secondary)',
              border: '1px solid var(--border)',
              borderRadius: '0.75rem',
              padding: '1rem',
              marginBottom: '1rem'
            }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Direct Quiz Link
              </label>
              <div style={{
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'center',
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.5rem',
                padding: '0.35rem 0.45rem 0.35rem 0.75rem'
              }}>
                <input 
                  type="text"
                  readOnly
                  value={typeof window !== 'undefined' ? `${window.location.origin}/quiz` : '/quiz'}
                  style={{
                    flex: 1,
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    fontFamily: 'monospace',
                    outline: 'none',
                    minWidth: 0
                  }}
                />
                <button
                  onClick={handleCopyQuizLink}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.85rem',
                    backgroundColor: quizCopied ? 'var(--success)' : 'var(--accent)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {quizCopied ? <CheckCheck size={15} /> : <Copy size={15} />}
                  <span>{quizCopied ? "Copied!" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                onClick={handleCopyQuizBroadcast}
                style={{
                  flex: '1 1 200px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 1rem',
                  backgroundColor: quizBroadcastCopied ? 'rgba(16, 185, 129, 0.2)' : 'rgba(56, 189, 248, 0.12)',
                  color: quizBroadcastCopied ? '#34D399' : '#38BDF8',
                  border: `1px solid ${quizBroadcastCopied ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.35)'}`,
                  borderRadius: '0.5rem',
                  fontSize: '0.85rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                {quizBroadcastCopied ? <CheckCheck size={16} /> : <Share2 size={16} />}
                <span>{quizBroadcastCopied ? "Report Copied!" : "Copy WhatsApp Quiz Report"}</span>
              </button>

              <a
                href="/quiz"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: '1 1 180px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 1rem',
                  backgroundColor: 'var(--surface-secondary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.5rem',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease'
                }}
              >
                <ExternalLink size={15} /> <span>Preview Candidate Screen</span>
              </a>

              <button
                onClick={() => fetchTeamQuiz(true)}
                disabled={quizLoading}
                title="Refresh Quiz Submissions"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 0.9rem',
                  backgroundColor: 'var(--surface-secondary)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.5rem',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  cursor: quizLoading ? 'not-allowed' : 'pointer',
                  opacity: quizLoading ? 0.6 : 1,
                  transition: 'all 0.2s ease'
                }}
              >
                <RefreshCw size={15} style={{ animation: quizLoading ? 'spin 1s linear infinite' : 'none' }} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Submissions & Scores Management Card */}
          <div className="card" data-tour="quiz-submissions-section">
            {/* Header with Title and Search/Filters */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Award size={20} style={{ color: 'var(--accent)' }} />
                  <span>Team Quiz Submissions & Scores</span>
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.83rem' }}>
                  Viewing submissions for <strong>{effectiveRound}</strong>
                </p>
              </div>

              {/* Round Selector Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-secondary)' }}>Round:</span>
                <select
                  value={quizRoundFilter}
                  onChange={(e) => setQuizRoundFilter(e.target.value)}
                  style={{
                    backgroundColor: 'var(--surface-secondary)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border)',
                    borderRadius: '0.45rem',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                >
                  <option value="All">All Rounds</option>
                  {(quizData.availableRounds || []).map(rnd => (
                    <option key={rnd} value={rnd}>{rnd}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4 Mini Stat Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.25rem'
            }}>
              {/* Card 1: Submissions */}
              <div style={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.65rem',
                padding: '0.85rem'
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Submitted
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                  {quizStats.count} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: 'var(--text-secondary)' }}>/ {quizStats.totalPossible}</span>
                </div>
                <div style={{ width: '100%', height: '5px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '9999px', marginTop: '0.45rem', overflow: 'hidden' }}>
                  <div style={{ width: `${quizStats.completionPct}%`, height: '100%', backgroundColor: 'var(--accent)', borderRadius: '9999px', transition: 'width 0.4s ease' }} />
                </div>
              </div>

              {/* Card 2: Average Score */}
              <div style={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.65rem',
                padding: '0.85rem'
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Average Score
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#60A5FA', marginTop: '0.25rem' }}>
                  {quizStats.avgScore} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: 'var(--text-secondary)' }}>/ {quizStats.avgTotalQ}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  {quizStats.avgPct}% team avg
                </div>
              </div>

              {/* Card 3: Top Score */}
              <div style={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.65rem',
                padding: '0.85rem'
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Highest Score
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#34D399', marginTop: '0.25rem' }}>
                  {quizStats.topScore} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: 'var(--text-secondary)' }}>/ {quizStats.avgTotalQ}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Leaderboard best
                </div>
              </div>

              {/* Card 4: Completion Rate */}
              <div style={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.65rem',
                padding: '0.85rem'
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Participation
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: quizStats.completionPct >= 80 ? '#34D399' : quizStats.completionPct >= 50 ? '#FBBF24' : '#F87171', marginTop: '0.25rem' }}>
                  {quizStats.completionPct}%
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  {quizStats.count} completed
                </div>
              </div>
            </div>

            {/* View Sub-Tabs and Search Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1rem' }}>
              {/* Segmented View Pills */}
              <div style={{
                display: 'inline-flex',
                backgroundColor: 'var(--surface-secondary)',
                padding: '0.25rem',
                borderRadius: '0.55rem',
                border: '1px solid var(--border-light)',
                gap: '0.25rem'
              }}>
                <button
                  type="button"
                  onClick={() => setQuizViewFilter('submitted')}
                  style={{
                    border: 'none',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '0.4rem',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    backgroundColor: quizViewFilter === 'submitted' ? 'var(--accent)' : 'transparent',
                    color: quizViewFilter === 'submitted' ? '#fff' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Submitted ({filteredQuizResults.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQuizViewFilter('pending')}
                  style={{
                    border: 'none',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '0.4rem',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    backgroundColor: quizViewFilter === 'pending' ? 'var(--accent)' : 'transparent',
                    color: quizViewFilter === 'pending' ? '#fff' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Yet to Submit ({pendingQuizMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQuizViewFilter('all')}
                  style={{
                    border: 'none',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '0.4rem',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    backgroundColor: quizViewFilter === 'all' ? 'var(--accent)' : 'transparent',
                    color: quizViewFilter === 'all' ? '#fff' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  All ({activeMembers.length})
                </button>
              </div>

              {/* Search Filter Input */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border)',
                borderRadius: '0.5rem',
                padding: '0.35rem 0.65rem',
                minWidth: '200px',
                flex: '1 1 200px',
                maxWidth: '320px'
              }}>
                <Search size={14} style={{ color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  placeholder="Search member name or phone..."
                  value={quizSearch}
                  onChange={(e) => setQuizSearch(e.target.value)}
                  style={{
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    width: '100%'
                  }}
                />
                {quizSearch && (
                  <button
                    onClick={() => setQuizSearch('')}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Content Lists */}
            {quizLoading && !quizData.settings ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                <div className="spinner" style={{ margin: '0 auto 1rem auto' }} />
                <p style={{ margin: 0, fontSize: '0.9rem' }}>Loading team quiz submissions...</p>
              </div>
            ) : quizViewFilter === 'submitted' ? (
              filteredQuizResults.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '3rem 1.5rem',
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '0.75rem',
                  border: '1px dashed var(--border)'
                }}>
                  <Trophy size={40} style={{ color: 'var(--text-secondary)', opacity: 0.5, marginBottom: '0.75rem' }} />
                  <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '1.05rem', fontWeight: '700' }}>
                    No Quiz Submissions Yet
                  </h4>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                    {quizSearch.trim()
                      ? `No submitted quizzes matching "${quizSearch}". Try clearing your search.`
                      : `No members from ${formatTeamName(team)} have submitted their quiz for ${effectiveRound} yet. Copy the quiz link above and share it in your WhatsApp reading group!`}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {filteredQuizResults.map((r, idx) => {
                    const scorePct = r.percentage !== undefined ? r.percentage : (r.totalQuestions > 0 ? Math.round((r.score / r.totalQuestions) * 100) : 0);
                    const isHigh = scorePct >= 80;
                    const isMed = scorePct >= 50 && scorePct < 80;
                    
                    const scoreBg = isHigh ? 'rgba(16, 185, 129, 0.15)' : isMed ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)';
                    const scoreColor = isHigh ? '#34D399' : isMed ? '#FBBF24' : '#F87171';
                    const scoreBorder = isHigh ? 'rgba(16, 185, 129, 0.35)' : isMed ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.35)';

                    const timeStr = formatTimeSpent(r.timeSpentSeconds);
                    const dateStr = formatQuizTimestamp(r.timestamp);
                    const isExpanded = expandedQuizMember === (r.whatsApp + r.round);

                    let parsedDetails = [];
                    if (r.details) {
                      try {
                        parsedDetails = typeof r.details === 'string' ? JSON.parse(r.details) : r.details;
                      } catch {
                        parsedDetails = [];
                      }
                    }

                    return (
                      <div
                        key={r.whatsApp + r.round + idx}
                        style={{
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border-light)',
                          borderRadius: '0.65rem',
                          padding: '0.85rem 1rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                          {/* Member info */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: '200px', flex: 1 }}>
                            <div style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              backgroundColor: 'rgba(37, 99, 235, 0.15)',
                              border: '1px solid rgba(37, 99, 235, 0.3)',
                              color: '#60A5FA',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: '800',
                              fontSize: '0.88rem',
                              flexShrink: 0
                            }}>
                              {r.fullName.trim().charAt(0).toUpperCase()}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                                  {r.fullName}
                                </span>
                                {r.isLeader && (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: '700',
                                    padding: '0.12rem 0.5rem',
                                    borderRadius: '0.35rem',
                                    backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                    color: '#60A5FA',
                                    border: '1px solid rgba(59, 130, 246, 0.3)'
                                  }}>
                                    👑 {r.leaderRole || 'Team Leader'}
                                  </span>
                                )}
                                {r.resolvedRosterName && (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: '500',
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                    color: 'var(--text-secondary)'
                                  }}>
                                    Roster: {r.resolvedRosterName}
                                  </span>
                                )}
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: '600',
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                  color: 'var(--text-secondary)'
                                }}>
                                  {r.round}
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                                {r.whatsApp && <span>📱 {r.whatsApp}</span>}
                                {dateStr && <span>📅 {dateStr}</span>}
                                {timeStr && <span>⏱️ {timeStr}</span>}
                              </div>
                            </div>
                          </div>

                          {/* Score Pill & Review Trigger */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-end',
                              backgroundColor: scoreBg,
                              border: `1px solid ${scoreBorder}`,
                              padding: '0.35rem 0.75rem',
                              borderRadius: '0.55rem',
                              minWidth: '85px',
                              textAlign: 'right'
                            }}>
                              <span style={{ fontSize: '1.1rem', fontWeight: '800', color: scoreColor, lineHeight: 1.1 }}>
                                {r.score} <span style={{ fontSize: '0.8rem', fontWeight: '500', opacity: 0.8 }}>/ {r.totalQuestions}</span>
                              </span>
                              <span style={{ fontSize: '0.74rem', fontWeight: '700', color: scoreColor }}>
                                {scorePct}%
                              </span>
                            </div>

                            {/* Expand Question Details Button */}
                            {Array.isArray(parsedDetails) && parsedDetails.length > 0 && (
                              <button
                                onClick={() => setExpandedQuizMember(isExpanded ? null : (r.whatsApp + r.round))}
                                title="Review Answers"
                                style={{
                                  background: 'none',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-secondary)',
                                  borderRadius: '0.45rem',
                                  padding: '0.4rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Question Breakdown Accordion */}
                        {isExpanded && Array.isArray(parsedDetails) && parsedDetails.length > 0 && (
                          <div style={{
                            marginTop: '0.85rem',
                            paddingTop: '0.85rem',
                            borderTop: '1px solid var(--border-light)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.5rem'
                          }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.2rem' }}>
                              Question Review Breakdown:
                            </div>
                            {parsedDetails.map((q, qIdx) => (
                              <div
                                key={q.questionId || qIdx}
                                style={{
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: q.isCorrect ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                  border: `1px solid ${q.isCorrect ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
                                  fontSize: '0.82rem'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', marginBottom: '0.25rem' }}>
                                  {q.isCorrect ? (
                                    <CheckCircle2 size={15} style={{ color: '#34D399', flexShrink: 0, marginTop: '2px' }} />
                                  ) : (
                                    <X size={15} style={{ color: '#F87171', flexShrink: 0, marginTop: '2px' }} />
                                  )}
                                  <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>
                                    {qIdx + 1}. {q.questionText}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.78rem', marginLeft: '1.4rem' }}>
                                  <span style={{ color: q.isCorrect ? '#34D399' : '#F87171' }}>
                                    <strong>Answered:</strong> {q.userAnswer}
                                  </span>
                                  {!q.isCorrect && (
                                    <span style={{ color: '#34D399' }}>
                                      <strong>Correct:</strong> {q.correctAnswer}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            ) : quizViewFilter === 'pending' ? (
              pendingQuizMembers.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '3rem 1.5rem',
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--border-light)'
                }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🎉</div>
                  <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '1.1rem', fontWeight: '800', color: '#34D399' }}>
                    All Members Have Submitted!
                  </h4>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    Every active member of {formatTeamName(team)} has completed their quiz for {effectiveRound}. Great leadership!
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {pendingQuizMembers.map((m) => {
                    const trimmedName = String(m.Member_Name || '').trim();
                    const phone = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m.Phone || m.Phone_Number || '').trim();
                    const waUrl = getWhatsAppReminderUrl(m, effectiveRound);

                    return (
                      <div
                        key={trimmedName}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border-light)',
                          borderLeft: '4px solid var(--warning)',
                          padding: '0.75rem 1rem',
                          borderRadius: '0.5rem',
                          gap: '0.75rem',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: '180px', flex: 1 }}>
                          <div style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(245, 158, 11, 0.15)',
                            color: '#FBBF24',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '700',
                            fontSize: '0.85rem',
                            flexShrink: 0
                          }}>
                            {trimmedName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span style={{ fontWeight: '600', fontSize: '0.92rem', color: 'var(--text-primary)', display: 'block' }}>
                              {trimmedName}
                              {m.isLeader && (
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: '700',
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                  color: '#60A5FA',
                                  border: '1px solid rgba(59, 130, 246, 0.3)',
                                  marginLeft: '0.4rem',
                                  display: 'inline-block'
                                }}>
                                  👑 {m.role || 'Leader'}
                                </span>
                              )}
                            </span>
                            {phone && (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                📱 {phone}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send Reminder on WhatsApp"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.4rem',
                                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                                color: '#34D399',
                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                fontSize: '0.78rem',
                                fontWeight: '700',
                                textDecoration: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <MessageSquare size={13} />
                              <span>Remind</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              /* View: All Active Members with Submission Status */
              filteredAllMembers.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '2.5rem 1rem',
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--border-light)'
                }}>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    No members match &ldquo;{quizSearch}&rdquo;
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {filteredAllMembers.map(m => {
                    const trimmedName = String(m.Member_Name || '').trim();
                    const phone = String(m.WhatsApp_Number || m.Whatsapp_Number || m.WhatsApp || m.Phone || m.Phone_Number || '').trim();
                    const matchedResult = (quizData.results || []).find(r => 
                      (isPhoneMatch(r.whatsApp, phone) || isNameMatch(r.fullName, trimmedName)) &&
                      (quizRoundFilter === 'All' || String(r.round || '').trim().toLowerCase() === String(quizRoundFilter).trim().toLowerCase())
                    );
                    const waUrl = getWhatsAppReminderUrl(m, effectiveRound);

                    return (
                      <div
                        key={trimmedName}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          backgroundColor: 'var(--surface-secondary)',
                          border: '1px solid var(--border-light)',
                          borderLeft: `4px solid ${matchedResult ? 'var(--success)' : 'var(--warning)'}`,
                          padding: '0.75rem 1rem',
                          borderRadius: '0.5rem',
                          gap: '0.75rem',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: '180px', flex: 1 }}>
                          <div style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            backgroundColor: matchedResult ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: matchedResult ? '#34D399' : '#FBBF24',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '700',
                            fontSize: '0.85rem',
                            flexShrink: 0
                          }}>
                            {trimmedName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span style={{ fontWeight: '600', fontSize: '0.92rem', color: 'var(--text-primary)', display: 'block' }}>
                              {trimmedName}
                              {m.isLeader && (
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: '700',
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                  color: '#60A5FA',
                                  border: '1px solid rgba(59, 130, 246, 0.3)',
                                  marginLeft: '0.4rem',
                                  display: 'inline-block'
                                }}>
                                  👑 {m.role || 'Leader'}
                                </span>
                              )}
                            </span>
                            {phone && (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                📱 {phone}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {matchedResult ? (
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              color: '#34D399',
                              border: '1px solid rgba(16, 185, 129, 0.35)',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '0.45rem',
                              fontWeight: '700',
                              fontSize: '0.82rem'
                            }}>
                              <CheckCircle2 size={14} />
                              <span>Score: {matchedResult.score}/{matchedResult.totalQuestions} ({matchedResult.percentage}%)</span>
                            </div>
                          ) : (
                            <>
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                                color: '#FBBF24',
                                border: '1px solid rgba(245, 158, 11, 0.3)',
                                padding: '0.35rem 0.65rem',
                                borderRadius: '0.45rem',
                                fontWeight: '700',
                                fontSize: '0.78rem'
                              }}>
                                ⏳ Yet to Submit
                              </span>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send Reminder on WhatsApp"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    padding: '0.35rem 0.75rem',
                                    borderRadius: '0.4rem',
                                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                                    color: '#34D399',
                                    border: '1px solid rgba(16, 185, 129, 0.35)',
                                    fontSize: '0.78rem',
                                    fontWeight: '700',
                                    textDecoration: 'none',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <MessageSquare size={13} />
                                  <span>Remind</span>
                                </a>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Guide & Interactive Spotlight Tour Modals */}
      <LeaderTutorialModal 
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        onStartInteractiveTour={() => {
          setShowGuideModal(false);
          setSelectedDay(currentDay);
          setShowSpotlightTour(true);
        }}
        team={team}
        settings={data?.settings}
        mornStart={mornStart}
        mornEnd={mornEnd}
        eveStart={eveStart}
        eveEnd={eveEnd}
        isReportingWindow={isReportingWindow}
        initialTab={guideInitialTab}
      />

      <LeaderTourSpotlight
        isOpen={showSpotlightTour}
        onClose={() => setShowSpotlightTour(false)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenFullGuide={() => setShowGuideModal(true)}
        settings={data?.settings}
        isReportingWindow={isReportingWindow}
        mornStart={mornStart}
        mornEnd={mornEnd}
        eveStart={eveStart}
        eveEnd={eveEnd}
        reportText={reportText}
        onEnsureReportPreview={handleEnsureReportPreview}
      />

      <NotificationReminderModal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        teamName={formatTeamName(team)}
      />
    </div>
  );
}
