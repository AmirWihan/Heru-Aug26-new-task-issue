"use client";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { usePathname } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Client, ClientLead, Task, Agreement, IntakeForm, IntakeFormAnalysis, ClientDocument, TeamMember, ApplicationStatus } from "@/lib/data";
import { CalendarCheck, FileText, MessageSquare, Download, Eye, Upload, CheckSquare, Plus, FilePlus, Trash2, Phone, Mail, Users, Sparkles, BrainCircuit, Loader2, AlertTriangle, Handshake, Landmark, Edit, FileHeart, AlertCircle, Flag, Package, CheckCircle, XCircle, FileDown, UserCheck, Megaphone } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { documentCategories, documents as documentTemplates, activityTypes, teamMembers } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "../ui/textarea";
import { Checkbox } from "../ui/checkbox";
import { useGlobalData } from "@/context/GlobalDataContext";
import { predictSuccess, SuccessPredictorOutput } from '@/ai/flows/success-predictor';
import { cn } from "@/lib/utils";
import { getCaseTimeline } from "@/ai/flows/case-timeline-flow";
import { CaseTimeline } from "@/components/case-timeline";
import { analyzeDocument, DocumentAnalysisOutput } from "@/ai/flows/document-analyzer";
import { DocumentViewer } from "@/components/document-viewer";
import { ApplicationProgress } from "@/components/application-progress";
import { LeadStatusProgress } from "@/components/lead-status-progress";
import { IntakeScoreQuestionnaire } from "../intake-score-questionnaire";
import { firestore, isFirebaseEnabled } from "@/lib/firebase";
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, Timestamp } from 'firebase/firestore';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";

// Discriminated union type for party
export type Party = (Client & { partyType: 'client' }) | (ClientLead & { partyType: 'lead' });

export interface PartyProfileProps {
  party: Party;
  onUpdateParty: (updated: Party) => void;
}

// Helper to get status badge variant for both types
const getStatusBadgeVariant = (status: string) => {
  switch (status.toLowerCase()) {
    case 'active':
    case 'active client':
      return 'success';
    case 'work permit': return 'info';
    case 'pending review': return 'warning';
    case 'high': return 'destructive';
    case 'new': return 'default';
    case 'contacted': return 'info';
    case 'qualified': return 'success';
    case 'unqualified': return 'destructive';
    default: return 'secondary';
  }
};

// --- Begin full ClientProfile superset logic ---

export const PartyProfile: React.FC<PartyProfileProps> = ({ party, onUpdateParty }) => {
  // All state and handlers from ClientProfile, adapted for party
  // ... (snip: all state variables, hooks, and handlers)
  // For brevity, this is a placeholder for the full migration, including:
  // - Document upload/assignment
  // - Activity, tasks, agreements, intake, timeline, dialogs, etc.
  // - Conditional logic for client/lead differences
  //
  // Key differences:
  // - Status: use correct status set
  // - Owner: show owner for leads, connected lawyer for clients
  // - Convert to client: show button/dialog for leads only

  // Document status badge variant (copied from ClientProfile)
  const getDocumentStatusBadgeVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved': return 'success' as const;
      case 'uploaded': return 'info' as const;
      case 'pending review': return 'warning' as const;
      case 'pending client review': return 'info' as const;
      case 'rejected': return 'destructive' as const;
      case 'requested': return 'secondary' as const;
      default: return 'secondary' as const;
    }
  };

  // Communications: simple WhatsApp chatbox state
  type ChatMessage = { id: number; from: 'me' | 'lead'; text: string; at: string };
  const [waChatInput, setWaChatInput] = useState('');
  const [waChatHistory, setWaChatHistory] = useState<ChatMessage[]>([]);
  const [waEnabled, setWaEnabled] = useState<boolean>(true);
  const { getCurrentWorkspaceKey } = useGlobalData?.() || ({} as any);
  const normalizePhoneForWa = (p?: string) => (p || '').replace(/\D/g, ''); // wa.me expects digits only w/ country code
  const waNumber = normalizePhoneForWa(party.phone);
  const canSendWhatsApp = waNumber.length >= 8 && waChatInput.trim().length > 0; // naive check
  // Load WA integration toggle from settings (per workspace)
  useEffect(() => {
    try {
      const wsKey = typeof getCurrentWorkspaceKey === 'function' ? getCurrentWorkspaceKey() : 'platform';
      const raw = localStorage.getItem(`integrations:whatsapp:${wsKey}`);
      if (raw) {
        const cfg = JSON.parse(raw);
        const isConfigured = !!cfg?.accessToken && !!cfg?.businessPhone;
        setWaEnabled(cfg?.enabled !== false && isConfigured);
      } else {
        setWaEnabled(false);
      }
    } catch {
      setWaEnabled(false);
    }
  }, [getCurrentWorkspaceKey]);
  // Subscribe to Firestore chat if enabled
  useEffect(() => {
    if (!isFirebaseEnabled || !firestore) return;
    const leadId = (party as any).id ?? party.name;
    const colRef = collection(firestore, 'leads', String(leadId), 'messages');
    const q = query(colRef, orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(
      q,
      {
        next: (snap) => {
          const msgs: ChatMessage[] = [];
          snap.forEach(doc => {
            const d = doc.data() as any;
            const ts: Timestamp | undefined = d.createdAt;
            msgs.push({
              id: d.id || Number(doc.id) || Date.now(),
              from: d.from === 'lead' ? 'lead' : 'me',
              text: d.text || '',
              at: ts ? new Date(ts.seconds * 1000).toISOString().slice(0, 16).replace('T', ' ') : (d.at || ''),
            });
          });
          setWaChatHistory(msgs);
        },
        error: (err) => {
          console.warn('Firestore messages listener error', err);
        },
      }
    );
    return () => unsub();
  }, [party, firestore]);
  const sendWhatsApp = async () => {
    if (!canSendWhatsApp) return;
    const text = waChatInput.trim();
    // optimistic append to local history
    const now = format(new Date(), 'yyyy-MM-dd HH:mm');
    const optimistic: ChatMessage = { id: Date.now(), from: 'me', text, at: now };
    setWaChatHistory(prev => [...prev, optimistic]);
    // persist to Firestore if available
    if (isFirebaseEnabled && firestore) {
      try {
        const leadId = (party as any).id ?? party.name;
        const colRef = collection(firestore, 'leads', String(leadId), 'messages');
        await addDoc(colRef, {
          id: optimistic.id,
          from: 'me',
          text,
          createdAt: serverTimestamp(),
        });
      } catch (e) {
        console.warn('Failed to persist WhatsApp message to Firestore', e);
      }
    }
    try {
      if (waEnabled) {
        await fetch('/api/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: waNumber, text, leadId: (party as any).id ?? party.name, leadName: party.name }),
        });
      } else {
        const encoded = encodeURIComponent(text);
        const url = `https://wa.me/${waNumber}?text=${encoded}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      // fallback to wa.me on error
      const encoded = encodeURIComponent(text);
      const url = `https://wa.me/${waNumber}?text=${encoded}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setWaChatInput('');
    }
  };

  // Local docs state for leads (clients use their own docs)
  const [leadDocs, setLeadDocs] = useState<ClientDocument[]>(() => (party as any).documents || []);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [viewingDocument, setViewingDocument] = useState<ClientDocument | null>(null);
  const [isDocAnalyzing, setIsDocAnalyzing] = useState(false);
  const [docAnalysisResult, setDocAnalysisResult] = useState<DocumentAnalysisOutput | null>(null);
  const [analyzedDocTitle, setAnalyzedDocTitle] = useState('');
  // Tabs state (controlled) to allow switching to Convert programmatically
  const [tabsValue, setTabsValue] = useState<string>('overview');

  // Tasks state for leads (clients use their own tasks on the party object)
  const [leadTasks, setLeadTasks] = useState<Task[]>(() => (party as any).tasks || []);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState<string>('');
  const [newTaskPriority, setNewTaskPriority] = useState<Task['priority']>('Medium');
  const { userProfile, tasks: globalTasks, addTask, updateTask } = useGlobalData?.() || ({} as any);

  // Lead activity log form state
  const [newActivityType, setNewActivityType] = useState<'Call' | 'Email' | 'Note'>('Email');
  const [newActivityNotes, setNewActivityNotes] = useState('');
  const addLeadActivity = () => {
    if (party.partyType !== 'lead') return;
    if (!newActivityNotes.trim()) return;
    const next = {
      id: Date.now(),
      type: newActivityType,
      notes: newActivityNotes.trim(),
      date: format(new Date(), 'yyyy-MM-dd HH:mm')
    };
    const updated = { ...party, activity: ([...(party as any).activity || [], next]) } as Party;
    onUpdateParty(updated);
    setNewActivityNotes('');
    setNewActivityType('Email');
  };

  const docs: ClientDocument[] = useMemo(() => {
    if (party.partyType === 'client') return ((party as Client).documents) || [];
    return leadDocs;
  }, [party, leadDocs]);

  const tasks: Task[] = useMemo(() => {
    if (party.partyType === 'client') return ((party as Client).tasks) || [];
    // For leads, show tasks from GLOBAL tasks filtered by this lead id
    const pid = (party as any).id;
    const list: Task[] = Array.isArray(globalTasks) ? globalTasks.filter(t => t?.client?.id === pid) : [];
    return list;
  }, [party, globalTasks]);

  const updateDocStatus = (docId: number, status: ClientDocument['status']) => {
    const updater = (arr: ClientDocument[]) => arr.map(d => d.id === docId ? { ...d, status } : d);
    if (party.partyType === 'client') {
      const updated = { ...(party as Client), documents: updater(((party as Client).documents) || []) } as Party;
      onUpdateParty(updated);
    } else {
      setLeadDocs(prev => updater(prev));
    }
  };

  // Lead-only: document CRUD helpers
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCategory, setNewDocCategory] = useState('');
  const [newDocType, setNewDocType] = useState<'form' | 'supporting'>('supporting');
  const [newDocUrl, setNewDocUrl] = useState('');
  // Local file selection for lead uploads
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canUploadDoc = useMemo(() => {
    const hasTitle = newDocTitle.trim().length > 0;
    const hasSource = !!selectedFile || newDocUrl.trim().length > 0;
    return hasTitle && hasSource;
  }, [newDocTitle, selectedFile, newDocUrl]);

  const addLeadDocument = () => {
    if (party.partyType !== 'lead') return;
    if (!newDocTitle.trim()) return;
    // create an object URL if a file is selected (for local preview)
    const objectUrl = selectedFile ? URL.createObjectURL(selectedFile) : undefined;
    const newDoc: ClientDocument = {
      id: Date.now(),
      title: newDocTitle.trim(),
      category: newDocCategory || 'General',
      dateAdded: format(new Date(), 'yyyy-MM-dd'),
      status: 'Uploaded',
      type: newDocType,
      url: newDocUrl || objectUrl || undefined,
    };
    setLeadDocs(prev => [newDoc, ...prev]);
    // auto-open viewer for the newly added document
    setViewingDocument(newDoc);
    setNewDocTitle('');
    setNewDocCategory('');
    setNewDocType('supporting');
    setNewDocUrl('');
    setSelectedFile(null);
    setSelectedFileName('');
  };

  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editType, setEditType] = useState<'form' | 'supporting'>('supporting');
  const [editUrl, setEditUrl] = useState('');
  const [editStatus, setEditStatus] = useState<ClientDocument['status']>('Uploaded');

  const startEditDoc = (doc: ClientDocument) => {
    setEditingDocId(doc.id);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
    setEditType(doc.type);
    setEditUrl(doc.url || '');
    setEditStatus(doc.status);
  };
  const cancelEditDoc = () => {
    setEditingDocId(null);
  };
  const saveEditDoc = () => {
    if (party.partyType !== 'lead' || editingDocId == null) return;
    setLeadDocs(prev => prev.map(d => d.id === editingDocId ? {
      ...d,
      title: editTitle,
      category: editCategory || d.category,
      type: editType,
      url: editUrl || undefined,
      status: editStatus,
    } : d));
    setEditingDocId(null);
  };
  const deleteDoc = (docId: number) => {
    if (party.partyType !== 'lead') return;
    setLeadDocs(prev => prev.filter(d => d.id !== docId));
    if (selectedDocId === docId) setSelectedDocId(null);
  };

  const handleAnalyzeDocument = async (doc: ClientDocument) => {
    setIsDocAnalyzing(true);
    setDocAnalysisResult(null);
    setAnalyzedDocTitle(doc.title);
    try {
      const result = await analyzeDocument({ title: doc.title, category: doc.category });
      setDocAnalysisResult(result);
    } finally {
      setIsDocAnalyzing(false);
    }
  };

  // Local toggle to show questionnaire even if a score exists
  const [showQuestionnaire, setShowQuestionnaire] = useState(false);

  // --- FST (Federal Skilled Trades) derived metrics from intake answers ---
  const intakeAnswers: Record<string, any> = useMemo(() => (
    ((party as any).intake?.answers) || {}
  ), [party]);

  const getClbLevel = (clb?: string): number => {
    const map: Record<string, number> = { CLB4: 4, CLB5: 5, CLB6: 6, CLB7: 7, CLB8: 8, CLB9: 9, CLB10: 10 };
    const key = String(clb || '').toUpperCase();
    return map[key] || 0;
  };

  const fst = useMemo(() => {
    const englishClb = getClbLevel(intakeAnswers.englishClb);
    const workYears = Number(intakeAnswers.work || 0);
    const canadianWorkYears = Number(intakeAnswers.canadianWorkYears || 0);
    const jobOffer = intakeAnswers.jobOffer === true || intakeAnswers.jobOffer === 'Yes';
    const langOk = englishClb >= 5; // simplified: overall CLB >=5
    const workOk = workYears >= 2;
    const offerOrCA = jobOffer || canadianWorkYears >= 1;
    const eligible = langOk && workOk && offerOrCA;
    const score = Math.min(
      0
      + (workOk ? 40 : Math.min(workYears * 20, 40))
      + (englishClb >= 5 ? 30 : Math.max(englishClb - 3, 0) * 5)
      + (canadianWorkYears >= 1 ? 10 : 0)
      + (jobOffer ? 20 : 0),
      100
    );
    return { score, eligible };
  }, [intakeAnswers]);

  return (
    <div className="animate-fade">
      {/* Hero Header — mirror ClientProfile */}
      <div className="flex flex-col sm:flex-row items-start gap-6">
        <Avatar className="w-24 h-24 border-2 border-primary">
          <AvatarImage src={party.avatar || (party.partyType === 'lead' ? party.owner?.avatar : undefined)} alt={party.name} />
          <AvatarFallback>{party.name?.split(' ').map(n => n[0]).join('')}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h2 className="text-2xl font-bold">{party.name}</h2>
                <Badge variant={getStatusBadgeVariant(party.status)}>{party.status}</Badge>
                {party.partyType === 'client' ? (
                  <Badge variant={getStatusBadgeVariant((party as any).caseType || '')}>{(party as any).caseType}</Badge>
                ) : (
                  <Badge variant="secondary">{party.source || 'Lead'}</Badge>
                )}
              </div>
              <p className="text-muted-foreground mt-1">{party.email} • {party.phone}</p>
            </div>
            {/* Right-side actions */}
            <div className="flex-shrink-0">
              {party.partyType === 'lead' && (
                <Button onClick={() => setTabsValue('convert')} className="font-bold">Convert to Client</Button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
            {party.partyType === 'client' ? (
              <>
                <div>
                  <p className="text-muted-foreground">Country of Origin</p>
                  <p className="font-medium">{(party as any).countryOfOrigin}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Current Location</p>
                  <p className="font-medium">{(party as any).currentLocation}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Age</p>
                  <p className="font-medium">{(party as any).age}</p>
                </div>
                <div>
                  <p suppressHydrationWarning className="text-muted-foreground">Joined</p>
                  <p suppressHydrationWarning className="font-medium">{(party as any).joined}</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-muted-foreground">Owner</p>
                  <p className="font-medium">{party.owner?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Source</p>
                  <p className="font-medium">{party.source || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Last Contact</p>
                  <p className="font-medium">{(party as any).lastContacted || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">{(party as any).createdDate || '—'}</p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs — mirror ClientProfile ordering */}
      <Tabs value={tabsValue} onValueChange={setTabsValue} className="mt-6">
        <div className="flex justify-between items-center border-b">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            {party.partyType === 'client' && <TabsTrigger value="agreements">Agreements</TabsTrigger>}
            {party.partyType === 'client' && <TabsTrigger value="intake-form">Intake Form</TabsTrigger>}
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            {party.partyType === 'client' && <TabsTrigger value="timeline">Timeline</TabsTrigger>}
            <TabsTrigger value="communications">Communications</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview TabContent — unified grid */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{party.partyType === 'lead' ? 'Lead Summary' : 'Case Summary'}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {party.partyType === 'lead' ? (
                    <LeadSummaryEditable
                      party={party}
                      onUpdateParty={onUpdateParty}
                    />
                  ) : (
                    <>
                      <div>
                        <p className="text-muted-foreground">Priority</p>
                        <p className="font-bold text-base">{(party as any).caseSummary?.priority}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Case Type</p>
                        <p className="font-semibold">{(party as any).caseSummary?.caseType}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Education</p>
                        <p className="font-semibold">{(party as any).educationLevel}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Current Status</p>
                        <Badge variant={getStatusBadgeVariant((party as any).caseSummary?.currentStatus)}>{(party as any).caseSummary?.currentStatus}</Badge>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2 space-y-6">
              {/* Lead Progress tracker — clickable stages */}
              {party.partyType === 'lead' && (
                <LeadStatusProgress
                  currentStatus={(party as any).status as any}
                  onChange={(next) => {
                    const updated = { ...party, status: next } as Party;
                    onUpdateParty(updated);
                  }}
                />
              )}
              {/* Intake Questionnaire for leads before AI Lead Score */}
              {party.partyType === 'lead' && (!(party as any).intake?.score || showQuestionnaire) && (
                <IntakeScoreQuestionnaire
                  onScore={async (score, answers) => {
                    // Update intake first
                    let updated: any = { ...party, intake: { ...((party as any).intake || {}), score, answers } };
                    try {
                      // Build CRS input from answers
                      const marital = (answers.maritalStatus || '').toString().toLowerCase() === 'married' ? 'married' : 'single';
                      const studiedInCanada = (answers.canadianStudy === true || answers.canadianStudy === 'Yes') ? 'yes' : 'no';
                      const hasJobOffer = (answers.jobOffer === true || answers.jobOffer === 'Yes') ? 'yes' : 'no';
                      const hasPNP = (answers.provincialNomination === true || answers.provincialNomination === 'Yes') ? 'yes' : 'no';
                      const hasSibling = (answers.adaptability === 'Yes') ? 'yes' : 'no';
                      const firstLang = (answers.firstLanguage || 'English').toString().toLowerCase() === 'french' ? 'french' : 'english';
                      const englishScores = (answers.englishAssessment === 'IELTS') ? {
                        listening: Number(answers.ieltsListening || 0),
                        reading: Number(answers.ieltsReading || 0),
                        writing: Number(answers.ieltsWriting || 0),
                        speaking: Number(answers.ieltsSpeaking || 0),
                      } : undefined;
                      const frenchScores = (typeof answers.frenchListening === 'number' && typeof answers.frenchReading === 'number' && typeof answers.frenchWriting === 'number' && typeof answers.frenchSpeaking === 'number') ? {
                        listening: Number(answers.frenchListening || 0),
                        reading: Number(answers.frenchReading || 0),
                        writing: Number(answers.frenchWriting || 0),
                        speaking: Number(answers.frenchSpeaking || 0),
                      } : undefined;
                      const spouseBlock = (answers.maritalStatus === 'Married' && (answers.spouseEducation || answers.spouseCanadianWorkYears || answers.spouseListening != null)) ? {
                        educationLevel: answers.spouseEducation || '',
                        canadianWorkExperience: Number(answers.spouseCanadianWorkYears || 0),
                        firstLanguageScores: (typeof answers.spouseListening === 'number' && typeof answers.spouseReading === 'number' && typeof answers.spouseWriting === 'number' && typeof answers.spouseSpeaking === 'number') ? {
                          listening: Number(answers.spouseListening || 0),
                          reading: Number(answers.spouseReading || 0),
                          writing: Number(answers.spouseWriting || 0),
                          speaking: Number(answers.spouseSpeaking || 0),
                        } : { listening: 0, reading: 0, writing: 0, speaking: 0 },
                      } : undefined;

                      const crsInput = {
                        maritalStatus: marital,
                        age: Number(answers.age || 0),
                        educationLevel: answers.education || '',
                        studiedInCanada,
                        canadianWorkExperience: Number(answers.canadianWorkYears || 0),
                        foreignWorkExperience: Number(answers.work || 0),
                        firstLanguage: firstLang,
                        englishScores,
                        frenchScores,
                        spouse: spouseBlock,
                        hasJobOffer,
                        hasProvincialNomination: hasPNP,
                        hasSiblingInCanada: hasSibling,
                      } as any;

                      const resp = await fetch('/api/crs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(crsInput) });
                      if (resp.ok) {
                        const crs = await resp.json();
                        updated = { ...updated, intake: { ...updated.intake, crs } };
                      }
                    } catch (e) {
                      console.warn('CRS calculation failed', e);
                    }
                    onUpdateParty(updated);
                    setShowQuestionnaire(false);
                  }}
                />
              )}
              {/* Score + Tasks row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* AI Lead Score Card, only after intake score is present */}
                {party.partyType === 'lead' && (party as any).intake?.score && !showQuestionnaire && (
                  <Card className="lg:col-span-2">
                    <CardHeader>
                      <div className="flex items-center justify-between gap-4">
                        <CardTitle>Eligibility Overview</CardTitle>
                        <Button size="sm" onClick={() => setShowQuestionnaire(true)}>Retake Screening</Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {(() => {
                        const fswScore = (party as any).intake?.score as number | undefined;
                        const fswTier = typeof fswScore === 'number' ? (fswScore >= 45 ? 'high' : fswScore >= 25 ? 'med' : 'low') : 'unknown';
                        const fswRing = fswTier === 'high' ? 'border-emerald-400' : fswTier === 'med' ? 'border-amber-400' : fswTier === 'low' ? 'border-rose-400' : 'border-muted';
                        let fswProbPct: string | number = '--';
                        let fswProbRing = 'border-muted';
                        if (typeof fswScore === 'number') {
                          if (fswScore >= 45) { fswProbPct = '80%'; fswProbRing = 'border-emerald-400'; }
                          else if (fswScore >= 25) { fswProbPct = '40%'; fswProbRing = 'border-amber-400'; }
                          else { fswProbPct = '10%'; fswProbRing = 'border-rose-400'; }
                        }
                        const fstScore = fst.score;
                        const fstTier = fstScore >= 70 ? 'high' : fstScore >= 40 ? 'med' : 'low';
                        const fstRing = fstTier === 'high' ? 'border-emerald-400' : fstTier === 'med' ? 'border-amber-400' : 'border-rose-400';
                        let fstProbPct: string | number = '--';
                        let fstProbRing = 'border-muted';
                        if (typeof fstScore === 'number') {
                          if (fstScore >= 70) { fstProbPct = '80%'; fstProbRing = 'border-emerald-400'; }
                          else if (fstScore >= 40) { fstProbPct = '40%'; fstProbRing = 'border-amber-400'; }
                          else { fstProbPct = '10%'; fstProbRing = 'border-rose-400'; }
                        }
                        return (
                          <>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-2">
                              {/* CRS Total Score */}
                              <div className="flex flex-col items-center justify-center">
                                <div className={`relative flex items-center justify-center w-28 h-28 rounded-full border-8 ${((party as any).intake?.crs?.totalScore ?? 0) >= 450 ? 'border-emerald-400' : ((party as any).intake?.crs?.totalScore ?? 0) >= 400 ? 'border-amber-400' : 'border-rose-400'} bg-white shadow-inner`}>
                                  <span className="text-2xl font-bold">{(party as any).intake?.crs?.totalScore ?? '--'}</span>
                                </div>
                                <div className="mt-2 flex items-center gap-1">
                                  <span className="text-sm font-semibold">CRS Score</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button aria-label="CRS score info" className="w-4 h-4 rounded-full border text-[10px] leading-4 flex items-center justify-center text-muted-foreground">?</button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top">
                                        <div className="max-w-[260px] text-xs text-muted-foreground">Comprehensive Ranking System total (0–1200). 450+ is often competitive but varies by draw.</div>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </div>
                              {/* FSW Screening Score removed by request */}

                              

                              {/* FST Score as circle */}
                              <div className="flex flex-col items-center justify-center">
                                <div className={`relative flex items-center justify-center w-28 h-28 rounded-full border-8 ${fstRing} bg-white shadow-inner`}>
                                  <span className="text-3xl font-bold">{fstScore}</span>
                                </div>
                                <div className="mt-2 flex items-center gap-1">
                                  <span className="text-sm font-semibold">FST Screening Score</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button aria-label="FST score info" className="w-4 h-4 rounded-full border text-[10px] leading-4 flex items-center justify-center text-muted-foreground">?</button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top">
                                        <div className="max-w-[280px] text-xs text-muted-foreground">Core needs: language (≈ CLB 5 overall), ≥2 yrs recent trade experience, and job offer or Canadian experience.</div>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                                
                              </div>

                              {/* Combined PR Possibility as circle (FSW/FST) */}
                              {(() => {
                                const parsePct = (v: string | number) => (typeof v === 'string' && v.endsWith('%')) ? parseInt(v) : (typeof v === 'number' ? v : 0);
                                const fswVal = parsePct(fswProbPct);
                                const fstVal = parsePct(fstProbPct);
                                const useFsw = fswVal >= fstVal;
                                const combinedPct = (fswVal === 0 && fstVal === 0) ? '--' : `${Math.max(fswVal, fstVal)}%`;
                                const combinedRing = useFsw ? fswProbRing : fstProbRing;
                                return (
                                  <div className="flex flex-col items-center justify-center">
                                    <div className={`relative flex items-center justify-center w-28 h-28 rounded-full border-8 ${combinedRing} bg-white shadow-inner`}>
                                      <span className="text-3xl font-bold">{combinedPct}</span>
                                    </div>
                                    <div className="mt-2 flex items-center gap-1">
                                      <span className="text-sm font-semibold">PR Possibility</span>
                                      <TooltipProvider>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <button aria-label="PR possibility info" className="w-4 h-4 rounded-full border text-[10px] leading-4 flex items-center justify-center text-muted-foreground">?</button>
                                          </TooltipTrigger>
                                          <TooltipContent side="top">
                                            <div className="max-w-[280px] text-xs text-muted-foreground">Combined likelihood using the higher of FSW or FST estimates, based on your screening answers. For guidance only.</div>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TooltipProvider>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                            <div className="mt-4 grid gap-2 text-xs text-muted-foreground">
                              <p>These are preliminary screening indicators to help understand potential pathways. Final eligibility depends on detailed documentation and IRCC rules.</p>
                            </div>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                )}

                {/* Lead Overview Tasks block */}
                {party.partyType === 'lead' && (
                  <Card className="lg:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-lg">Tasks</CardTitle>
                      <CardDescription>Quickly add and manage tasks right from the overview.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-4 grid gap-3 md:grid-cols-5">
                        <Input
                          placeholder="Task title"
                          value={newTaskTitle}
                          onChange={e => setNewTaskTitle(e.target.value)}
                          className="md:col-span-2"
                        />
                        <Input
                          type="date"
                          value={newTaskDue}
                          onChange={e => setNewTaskDue(e.target.value)}
                          title="Due date"
                        />
                        <Select value={newTaskPriority} onValueChange={(v) => setNewTaskPriority(v as Task['priority'])}>
                          <SelectTrigger className="w-full"><SelectValue placeholder="Priority" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="High">High</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="Low">Low</SelectItem>
                          </SelectContent>
                        </Select>
                        <div className="md:col-span-5 flex justify-end">
                          <Button size="sm" onClick={() => {
                            if (!newTaskTitle.trim()) return;
                            const task: Task = {
                              id: Date.now(),
                              title: newTaskTitle.trim(),
                              description: undefined,
                              client: { id: (party as any).id, name: party.name, avatar: (party as any).avatar || '' },
                              assignedTo: userProfile ? { name: userProfile.name, avatar: (userProfile as any).avatar || '' } : { name: 'Owner', avatar: '' },
                              dueDate: newTaskDue || format(new Date(), 'yyyy-MM-dd'),
                              priority: newTaskPriority,
                              status: 'To Do',
                            };
                            try { console.log('[PartyProfile] addTask()', task); } catch {}
                            if (typeof addTask === 'function') addTask(task);
                            setNewTaskTitle('');
                            setNewTaskDue('');
                            setNewTaskPriority('Medium');
                          }}>Add Task</Button>
                        </div>
                      </div>

                      {(!tasks || tasks.length === 0) ? (
                        <div className="text-center py-6 text-muted-foreground">No tasks yet.</div>
                      ) : (
                        <div className="border rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Title</TableHead>
                                <TableHead>Due</TableHead>
                                <TableHead>Priority</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {tasks.slice(0, 5).map(t => (
                                <TableRow key={t.id}>
                                  <TableCell className="font-medium">{t.title}</TableCell>
                                  <TableCell>{t.dueDate}</TableCell>
                                  <TableCell>
                                    <Badge variant={t.priority === 'High' ? 'destructive' : t.priority === 'Medium' ? 'warning' : 'secondary'}>{t.priority}</Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Select
                                      value={t.status}
                                      onValueChange={(v) => {
                                        if (typeof updateTask === 'function') updateTask(t.id, { status: v as Task['status'] });
                                      }}
                                    >
                                      <SelectTrigger className="w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="To Do">To Do</SelectItem>
                                        <SelectItem value="In Progress">In Progress</SelectItem>
                                        <SelectItem value="Completed">Completed</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {/* Delete not yet supported globally; updateTask/remove can be added in GlobalData later */}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
              {/* End Intake/AI Lead Score logic */}

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Recent Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  {party.partyType === 'lead' && (
                    <div className="mb-4 grid gap-3 md:grid-cols-5">
                      <Select value={newActivityType} onValueChange={(v) => setNewActivityType(v as 'Call' | 'Email' | 'Note')}>
                        <SelectTrigger className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Email">Email</SelectItem>
                          <SelectItem value="Call">Call</SelectItem>
                          <SelectItem value="Note">Note</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        placeholder="Notes (e.g., discussed pricing, sent follow-up, chat recap)"
                        value={newActivityNotes}
                        onChange={e => setNewActivityNotes(e.target.value)}
                        className="md:col-span-3"
                      />
                      <div className="flex justify-end">
                        <Button size="sm" onClick={addLeadActivity}>Log Activity</Button>
                      </div>
                    </div>
                  )}
                  {!(party as any).activity?.length ? (
                    <div className="text-center py-10 text-muted-foreground">No activity logged yet.</div>
                  ) : (
                    <div className="space-y-3">
                      {(party as any).activity.map((a: any) => (
                        <div key={a.id} className="flex items-start justify-between border rounded-md p-3">
                          <div>
                            <div className="font-medium">{a.type}</div>
                            <div className="text-sm text-muted-foreground">{a.notes}</div>
                          </div>
                          <div className="text-xs text-muted-foreground">{a.date}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Documents TabContent — mirrors ClientProfile minimal parity */}
        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Documents</CardTitle>
              <CardDescription>Manage and review documents for this {party.partyType}.</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Lead-only upload form */}
              {party.partyType === 'lead' && (
                <div className="mb-4 grid gap-2 md:grid-cols-6">
                  <Input placeholder="Document title" value={newDocTitle} onChange={e => setNewDocTitle(e.target.value)} className="md:col-span-2" />
                  <Select value={newDocCategory} onValueChange={setNewDocCategory}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Category" /></SelectTrigger>
                    <SelectContent>
                      {documentCategories?.map((c: any) => (
                        <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                      ))}
                      <SelectItem value="General">General</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={newDocType} onValueChange={(v) => setNewDocType(v as 'form' | 'supporting')}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="supporting">Supporting</SelectItem>
                      <SelectItem value="form">Form</SelectItem>
                    </SelectContent>
                  </Select>
                  {/* File picker + optional URL */}
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files && e.target.files[0];
                        setSelectedFile(f || null);
                        setSelectedFileName(f ? f.name : '');
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      Choose File
                    </Button>
                    <span className="text-xs text-muted-foreground truncate max-w-[120px]" title={selectedFileName}>
                      {selectedFileName || 'No file chosen'}
                    </span>
                  </div>
                  <Input placeholder="URL (optional)" value={newDocUrl} onChange={e => setNewDocUrl(e.target.value)} />
                  <div className="md:col-span-6 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      {canUploadDoc ? 'Ready to upload.' : 'Enter a title and choose a file or provide a URL.'}
                    </p>
                    <Button size="sm" onClick={addLeadDocument} disabled={!canUploadDoc} title={!canUploadDoc ? 'Enter a title and choose a file or URL' : 'Upload'}>
                      Upload
                    </Button>
                  </div>
                </div>
              )}

              {(!docs || docs.length === 0) ? (
                <div className="text-center py-10 text-muted-foreground">No documents yet.</div>
              ) : (
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {docs.map(doc => {
                        const isEditing = party.partyType === 'lead' && editingDocId === doc.id;
                        return (
                          <TableRow key={doc.id} onClick={() => setSelectedDocId(doc.id)} className={cn("cursor-pointer", selectedDocId === doc.id && "bg-muted")}>
                            <TableCell className="font-medium">
                              {isEditing ? (
                                <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                              ) : (
                                doc.title
                              )}
                            </TableCell>
                            <TableCell>
                              {isEditing ? (
                                <Select value={editCategory} onValueChange={setEditCategory}>
                                  <SelectTrigger className="w-full"><SelectValue placeholder="Category" /></SelectTrigger>
                                  <SelectContent>
                                    {documentCategories?.map((c: any) => (
                                      <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                                    ))}
                                    <SelectItem value="General">General</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                doc.category
                              )}
                            </TableCell>
                            <TableCell>
                              {isEditing ? (
                                <Select value={editStatus} onValueChange={(v) => setEditStatus(v as ClientDocument['status'])}>
                                  <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
                                  <SelectContent>
                                    {(['Uploaded','Pending Review','Approved','Rejected','Requested','Pending Client Review'] as const).map(s => (
                                      <SelectItem key={s} value={s}>{s}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Badge variant={getDocumentStatusBadgeVariant(doc.status)}>{doc.status}</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right space-x-1">
                              {isEditing ? (
                                <>
                                  <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); cancelEditDoc(); }}>Cancel</Button>
                                  <Button variant="default" size="sm" onClick={(e) => { e.stopPropagation(); saveEditDoc(); }}>Save</Button>
                                </>
                              ) : (
                                <>
                                  <Button variant="ghost" size="icon" title="View Document" onClick={(e) => { e.stopPropagation(); setViewingDocument(doc); }}><Eye className="h-4 w-4" /></Button>
                                  <Button variant="ghost" size="icon" title="Analyze with AI" onClick={(e) => { e.stopPropagation(); handleAnalyzeDocument(doc); }}><Sparkles className="h-4 w-4 text-primary" /></Button>
                                  <Button variant="ghost" size="icon" title="Approve" onClick={(e) => { e.stopPropagation(); updateDocStatus(doc.id, 'Approved');}}><CheckCircle className="h-4 w-4 text-green-600" /></Button>
                                  <Button variant="ghost" size="icon" title="Reject" onClick={(e) => { e.stopPropagation(); updateDocStatus(doc.id, 'Rejected');}}><XCircle className="h-4 w-4 text-red-600" /></Button>
                                  {party.partyType === 'lead' && (
                                    <>
                                      <Button variant="ghost" size="icon" title="Edit" onClick={(e) => { e.stopPropagation(); startEditDoc(doc); }}><Edit className="h-4 w-4" /></Button>
                                      <Button variant="ghost" size="icon" title="Delete" onClick={(e) => { e.stopPropagation(); deleteDoc(doc.id); }}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                                    </>
                                  )}
                                </>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Fullscreen Viewer */}
          <DocumentViewer
            isOpen={!!viewingDocument}
            onOpenChange={(open) => { if (!open) setViewingDocument(null); }}
            document={viewingDocument ? { title: viewingDocument.title, url: viewingDocument.url } : null}
          />
        </TabsContent>

        {/* Agreements / Convert */}
        {party.partyType === 'client' && (
          <TabsContent value="agreements" className="mt-4">
            {/* Agreements UI (omitted) */}
          </TabsContent>
        )}
        {party.partyType === 'lead' && (
          <TabsContent value="convert" className="mt-4">
            <Button size="lg" onClick={() => { /* conversion logic */ }}>Convert to Client</Button>
          </TabsContent>
        )}

        {/* Intake Form (clients only) */}
        {party.partyType === 'client' && (
          <TabsContent value="intake-form" className="mt-4">
            {/* Intake UI (omitted) */}
          </TabsContent>
        )}

        {/* Tasks */}
        <TabsContent value="tasks" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tasks</CardTitle>
              <CardDescription>Track tasks for this {party.partyType}.</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Lead-only task add form */}
              {party.partyType === 'lead' && (
                <div className="mb-4 grid gap-3 md:grid-cols-5">
                  <Input
                    placeholder="Task title"
                    value={newTaskTitle}
                    onChange={e => setNewTaskTitle(e.target.value)}
                    className="md:col-span-2"
                  />
                  <Input
                    type="date"
                    value={newTaskDue}
                    onChange={e => setNewTaskDue(e.target.value)}
                    title="Due date"
                  />
                  <Select value={newTaskPriority} onValueChange={(v) => setNewTaskPriority(v as Task['priority'])}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Priority" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="md:col-span-5 flex justify-end">
                    <Button size="sm" onClick={() => {
                      if (!newTaskTitle.trim()) return;
                      const task: Task = {
                        id: Date.now(),
                        title: newTaskTitle.trim(),
                        description: undefined,
                        client: { id: (party as any).id, name: party.name, avatar: (party as any).avatar || '' },
                        assignedTo: userProfile ? { name: userProfile.name, avatar: (userProfile as any).avatar || '' } : { name: 'Owner', avatar: '' },
                        dueDate: newTaskDue || format(new Date(), 'yyyy-MM-dd'),
                        priority: newTaskPriority,
                        status: 'To Do',
                      };
                      setLeadTasks(prev => [task, ...prev]);
                      setNewTaskTitle('');
                      setNewTaskDue('');
                      setNewTaskPriority('Medium');
                    }}>Add Task</Button>
                  </div>
                </div>
              )}

              {(!tasks || tasks.length === 0) ? (
                <div className="text-center py-10 text-muted-foreground">No tasks yet.</div>
              ) : (
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks.map(t => (
                        <TableRow key={t.id}>
                          <TableCell className="font-medium">{t.title}</TableCell>
                          <TableCell>{t.dueDate}</TableCell>
                          <TableCell>
                            <Badge variant={t.priority === 'High' ? 'destructive' : t.priority === 'Medium' ? 'warning' : 'secondary'}>{t.priority}</Badge>
                          </TableCell>
                          <TableCell>
                            {party.partyType === 'lead' ? (
                              <Select
                                value={t.status}
                                onValueChange={(v) => setLeadTasks(prev => prev.map(x => x.id === t.id ? { ...x, status: v as Task['status'] } : x))}
                              >
                                <SelectTrigger className="w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="To Do">To Do</SelectItem>
                                  <SelectItem value="In Progress">In Progress</SelectItem>
                                  <SelectItem value="Completed">Completed</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge variant={t.status === 'Completed' ? 'success' : t.status === 'In Progress' ? 'info' : 'secondary'}>{t.status}</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            {party.partyType === 'lead' && (
                              <>
                                <Button variant="ghost" size="sm" onClick={() => setLeadTasks(prev => prev.map(x => x.id === t.id ? { ...x, status: 'Completed' } : x))}>Mark Done</Button>
                                <Button variant="ghost" size="icon" title="Delete" onClick={() => setLeadTasks(prev => prev.filter(x => x.id !== t.id))}>
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Timeline (clients only) */}
        {party.partyType === 'client' && (
          <TabsContent value="timeline" className="mt-4">
            {/* Timeline UI (omitted) */}
          </TabsContent>
        )}

        {/* Communications — WhatsApp chatbox */}
        <TabsContent value="communications" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span>Communications</span>
                <span className="text-sm font-normal text-muted-foreground">WhatsApp to {party.name} · {party.phone || 'No phone'}</span>
              </CardTitle>
              <CardDescription>
                Messages send via WhatsApp Web. Ensure the phone number includes country code. {waEnabled ? 'WhatsApp Business is configured for this workspace.' : 'WhatsApp Business is not configured; set it up in Settings → Integrations to enable full features.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {!waEnabled && (
                  <div className="p-3 rounded-md border bg-muted/30 text-sm flex items-center justify-between">
                    <div>
                      WhatsApp Business integration isn’t configured. You can still send via WhatsApp Web below, but inbound/persistence may be limited.
                    </div>
                    <div className="shrink-0">
                      <Button variant="outline" asChild>
                        <a href="/lawyer/settings">Open Settings</a>
                      </Button>
                    </div>
                  </div>
                )}
                {/* History */}
                <div className="border rounded-md h-[280px] overflow-auto bg-background p-3 space-y-2">
                  {waChatHistory.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No messages yet. Compose below to send via WhatsApp.</div>
                  ) : (
                    waChatHistory.map(m => (
                      <div key={m.id} className={cn('max-w-[80%] rounded-md px-3 py-2 text-sm', m.from === 'me' ? 'ml-auto bg-primary text-primary-foreground' : 'mr-auto bg-muted')}>
                        <div>{m.text}</div>
                        <div className={cn('text-[10px] mt-1', m.from === 'me' ? 'opacity-80' : 'text-muted-foreground')}>{m.at}</div>
                      </div>
                    ))
                  )}
                </div>
                {/* Composer */}
                <div className="flex gap-2">
                  <Textarea
                    value={waChatInput}
                    onChange={e => setWaChatInput(e.target.value)}
                    placeholder={waNumber ? 'Type a message to send via WhatsApp…' : 'Add a valid phone number with country code to enable WhatsApp'}
                    className="min-h-[44px]"
                  />
                  <div className="flex flex-col gap-2">
                    <Button onClick={sendWhatsApp} disabled={!canSendWhatsApp} title={!canSendWhatsApp ? 'Phone must include country code and message cannot be empty' : 'Send via WhatsApp'}>
                      Send
                    </Button>
                    <Button variant="outline" onClick={() => waNumber && window.open(`https://wa.me/${waNumber}`, '_blank', 'noopener,noreferrer')} disabled={!waNumber}>
                      Open WhatsApp
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs and popups shared with ClientProfile would be implemented here */}
    </div>
  );
};
// --- End full ClientProfile superset logic ---

// --- Editable Lead Summary for left panel ---
import { Pencil } from "lucide-react";

const LeadSummaryEditable: React.FC<{ party: Party; onUpdateParty: (updated: Party) => void }> = ({ party, onUpdateParty }) => {
  const [editing, setEditing] = React.useState(false);
  const answers = (party as any).intake?.answers || {};
  const score = (party as any).intake?.score as number | undefined;
  // Contact fields
  const [fullName, setFullName] = React.useState<string>(party.name || "");
  const [email, setEmail] = React.useState<string>(party.email || "");
  const [phone, setPhone] = React.useState<string>(party.phone || "");
  // Owner field (by name)
  const lead = (party as any).partyType === 'lead' ? (party as ClientLead & { partyType: 'lead' }) : null;
  const [ownerName, setOwnerName] = React.useState<string>(lead?.owner?.name || "");
  const [priority, setPriority] = React.useState<string>(() => {
    if (typeof score === "number") {
      if (score >= 70) return "High";
      if (score >= 50) return "Medium";
      return "Low";
    }
    return (party as any).priority || "";
  });
  const [caseType, setCaseType] = React.useState<string>((party as any).caseType || "");
  const [education, setEducation] = React.useState<string>(answers.education || "");
  const [visaStatus, setVisaStatus] = React.useState<string>((party as any).currentVisaStatus || "");

  const [saving, setSaving] = React.useState(false);

  const handleSave = () => {
    setSaving(true);
    // Compose new party object minimally
    const selectedOwner = teamMembers.find(tm => tm.name === ownerName);
    let updated: Party;
    if ((party as any).partyType === 'lead') {
      const updatedLead: ClientLead & { partyType: 'lead' } = {
        ...(party as ClientLead),
        partyType: 'lead',
        name: fullName || party.name,
        email: email || party.email,
        phone: phone || party.phone,
        owner: selectedOwner ? { name: selectedOwner.name, avatar: selectedOwner.avatar } : (lead?.owner || { name: '', avatar: '' }),
        source: (party as any).source,
        lastContacted: (party as any).lastContacted,
        createdDate: (party as any).createdDate,
        intake: {
          ...(party as any).intake,
          answers: {
            ...answers,
            education: education || answers.education,
          },
          score: (party as any).intake?.score,
          summary: (party as any).intake?.summary,
          submittedAt: (party as any).intake?.submittedAt,
          data: (party as any).intake?.data,
          status: (party as any).intake?.status,
        },
      };
      // preserve fields not edited
      updatedLead.status = (party as any).status;
      updatedLead.company = (party as any).company;
      updatedLead.avatar = (party as any).avatar;
      updatedLead.activity = (party as any).activity;
      updated = updatedLead as Party;
    } else {
      updated = {
        ...party,
        name: fullName || party.name,
        email: email || party.email,
        phone: phone || party.phone,
        intake: {
          ...(party as any).intake,
          answers: {
            ...answers,
            education: education || answers.education,
          },
        },
      } as Party;
    }
    onUpdateParty(updated as Party);
    setSaving(false);
    setEditing(false);
  };

  return (
    <div className="relative">
      {!editing && (
        <Button variant="ghost" size="icon" className="absolute top-0 right-0" onClick={() => setEditing(true)} title="Edit lead info">
          <Pencil className="w-4 h-4" />
        </Button>
      )}
      {editing ? (
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); handleSave(); }}>
          {/* Contact info */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Lead full name" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input type="email" id="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1-555-0123" />
              </div>
            </div>
          </div>
          {/* Owner select (leads only) */}
          {(party as any).partyType === 'lead' && (
            <div>
              <Label htmlFor="owner">Owner</Label>
              <Select value={ownerName} onValueChange={setOwnerName}>
                <SelectTrigger><SelectValue placeholder="Select owner" /></SelectTrigger>
                <SelectContent>
                  {teamMembers.map(tm => (
                    <SelectItem key={tm.id} value={tm.name}>{tm.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="priority">Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger><SelectValue placeholder="Select priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="High">High</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="caseType">Case Type</Label>
            <Input id="caseType" value={caseType} onChange={e => setCaseType(e.target.value)} placeholder="e.g. Student visa" />
          </div>
          <div>
            <Label htmlFor="education">Education</Label>
            <Input id="education" value={education} onChange={e => setEducation(e.target.value)} placeholder="e.g. Master" />
          </div>
          <div>
            <Label htmlFor="visaStatus">Current visa Status</Label>
            <Input id="visaStatus" value={visaStatus} onChange={e => setVisaStatus(e.target.value)} placeholder="e.g. Tourist Visa" />
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {/* Top row: Priority, Case Type, Visa, Last Contact */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-muted-foreground">Priority</p>
              <div className="flex items-center gap-2">
                <Badge variant={priority === 'High' ? 'destructive' : priority === 'Medium' ? 'warning' : 'secondary'}>{priority || '—'}</Badge>
                {typeof score === 'number' && (
                  <span className="text-xs text-muted-foreground">Score: {score}</span>
                )}
              </div>
            </div>
            <div>
              <p className="text-muted-foreground">Case Type</p>
              <p className={caseType ? "font-semibold" : "text-muted-foreground italic"}>{caseType || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Current Visa Status</p>
              <p className={visaStatus ? "font-semibold" : "text-muted-foreground italic"}>{visaStatus || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Last Contact</p>
              <p className="font-semibold">{(party as any).lastContacted || "—"}</p>
            </div>
          </div>

          {/* Divider-like spacing */}
          <div className="h-px bg-muted/60" />

          {/* Screening Answers Summary — connected to intake.answers */}
          <div className="space-y-2">
            <p className="text-sm font-medium">Screening Summary</p>
            <div className="grid grid-cols-2 gap-2">
              <SummaryItem label="Age" value={answers.age ?? '—'} />
              <SummaryItem label="Education" value={answers.education || '—'} />
              <SummaryItem label="English (CLB)" value={answers.englishClb || '—'} />
              {/* IELTS breakdown when applicable */}
              <SummaryItem label="English Test" value={answers.englishAssessment || '—'} />
              {answers.englishAssessment === 'IELTS' && (
                <>
                  <SummaryItem label="IELTS Listening" value={answers.ieltsListening ?? '—'} />
                  <SummaryItem label="IELTS Reading" value={answers.ieltsReading ?? '—'} />
                  <SummaryItem label="IELTS Writing" value={answers.ieltsWriting ?? '—'} />
                  <SummaryItem label="IELTS Speaking" value={answers.ieltsSpeaking ?? '—'} />
                </>
              )}
              <SummaryItem label="French (CLB)" value={answers.frenchClb || '—'} />
              <SummaryItem label="Work (yrs)" value={answers.work ?? '—'} />
              <SummaryItem label="Canadian Work (yrs)" value={answers.canadianWorkYears ?? '—'} />
              <SummaryItem label="Job Offer" value={answers.jobOffer === true || answers.jobOffer === 'Yes' ? 'Yes' : answers.jobOffer === false ? 'No' : '—'} />
              <SummaryItem label="Canadian Study" value={answers.canadianStudy === true || answers.canadianStudy === 'Yes' ? 'Yes' : answers.canadianStudy === false ? 'No' : '—'} />
              <SummaryItem label="PNP" value={answers.provincialNomination === true || answers.provincialNomination === 'Yes' ? 'Yes' : answers.provincialNomination === false ? 'No' : '—'} />
              <SummaryItem label="Relatives in Canada" value={answers.adaptability || '—'} />
              <SummaryItem label="Marital Status" value={answers.maritalStatus || '—'} />
              {(answers.maritalStatus === 'Married') && (
                <>
                  <SummaryItem label="Spouse Education" value={answers.spouseEducation || '—'} />
                  <SummaryItem label="Spouse English (CLB)" value={answers.spouseEnglishClb || '—'} />
                  <SummaryItem label="Spouse French (CLB)" value={answers.spouseFrenchClb || '—'} />
                </>
              )}
              <SummaryItem label="Has Children" value={answers.hasChildren === true ? 'Yes' : answers.hasChildren === false ? 'No' : '—'} />
              {answers.hasChildren && (
                <SummaryItem label="Children Count" value={answers.childrenCount ?? '—'} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Small helper component for summary chips
const SummaryItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex flex-col">
    <span className="text-xs text-muted-foreground">{label}</span>
    <span className="text-sm font-medium px-2 py-1 rounded-md bg-muted/60 inline-block mt-1">{String(value)}</span>
  </div>
);

