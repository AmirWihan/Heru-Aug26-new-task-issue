'use client';
import { useState, useMemo } from 'react';
import { MoreHorizontal, PlusCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { useGlobalData } from '@/context/GlobalDataContext';
import type { ApplicationExt } from '@/context/GlobalDataContext';

// Use ApplicationExt from GlobalDataContext

export function ApplicationsPage() {
    const { applications, updateApplication, addApplication, teamMembers } = useGlobalData();
    const [selectedApp, setSelectedApp] = useState<ApplicationExt | null>(null);
    const [isViewOpen, setIsViewOpen] = useState(false);
    const [isStatusOpen, setIsStatusOpen] = useState(false);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [statusToUpdate, setStatusToUpdate] = useState('');
    const [assigneeToUpdate, setAssigneeToUpdate] = useState<any | null>(null);
    // Filters
    const [statusFilter, setStatusFilter] = useState<string>('__ALL__');
    const [dateFrom, setDateFrom] = useState<string>('');
    const [dateTo, setDateTo] = useState<string>('');
    // New Application dialog state
    const [isNewOpen, setIsNewOpen] = useState(false);
    const [newClientName, setNewClientName] = useState('');
    const [newAppType, setNewAppType] = useState('Work Permit');
    const [newPriority, setNewPriority] = useState<'High'|'Medium'|'Low'>('Medium');
    const [newAssigneeId, setNewAssigneeId] = useState<string>('');

    const openView = (app: any) => {
        setSelectedApp(app);
        setIsViewOpen(true);
    };

    // Inline editing state for the Details dialog
    const [editStatus, setEditStatus] = useState<string>('');
    const [editNextStep, setEditNextStep] = useState<string>('');
    const [editEta, setEditEta] = useState<string>('');
    const [editLastChecked, setEditLastChecked] = useState<string>('');
    const [newNote, setNewNote] = useState<string>('');
    const [newDoc, setNewDoc] = useState<string>('');

    // Sync editor state when opening/choosing app
    const syncEditorsFromApp = (app: any) => {
        setEditStatus(app?.status || 'New');
        setEditNextStep(app?.nextStep || '');
        setEditEta(app?.estimatedFinish || '');
        setEditLastChecked(app?.lastChecked || '');
    };

    // When selecting to view, also sync
    const handleOpenView = (app: any) => {
        openView(app);
        syncEditorsFromApp(app);
    };

    const getStatusBadgeVariant = (status: string) => {
        switch (status.toLowerCase()) {
            case 'approved': return 'success';
            case 'pending': return 'warning';
            case 'under review': return 'info';
            case 'additional info requested': return 'destructive';
            default: return 'secondary';
        }
    };

    const getPriorityBadgeVariant = (priority: string) => {
        switch (priority.toLowerCase()) {
            case 'high': return 'destructive';
            case 'medium': return 'warning';
            case 'low': return 'secondary';
            default: return 'default';
        }
    };

    const filteredApps = useMemo(() => {
        return applications.filter(app => {
            // Status filter
            if (statusFilter !== '__ALL__' && app.status !== statusFilter) return false;
            // Date range filter (submitted expected as YYYY-MM-DD)
            if (dateFrom) {
                const appDate = new Date(app.submitted);
                const fromDate = new Date(dateFrom);
                if (isFinite(appDate.getTime()) && isFinite(fromDate.getTime())) {
                    if (appDate < fromDate) return false;
                }
            }
            if (dateTo) {
                const appDate = new Date(app.submitted);
                const toDate = new Date(dateTo);
                // Include the entire 'to' day by setting end to 23:59:59
                if (isFinite(appDate.getTime()) && isFinite(toDate.getTime())) {
                    toDate.setHours(23, 59, 59, 999);
                    if (appDate > toDate) return false;
                }
            }
            return true;
        });
    }, [applications, statusFilter, dateFrom, dateTo]);

    return (
        <>
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle className="font-headline">All Applications</CardTitle>
                    <Button onClick={() => setIsNewOpen(true)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        New Application
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col md:flex-row gap-3 md:items-end mb-4">
                    <div className="w-full md:w-64">
                        <label className="block text-xs text-muted-foreground mb-1">Status</label>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="h-9"><SelectValue placeholder="All statuses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="__ALL__">All</SelectItem>
                                <SelectItem value="New">New</SelectItem>
                                <SelectItem value="Profile Setup">Profile Setup</SelectItem>
                                <SelectItem value="Awaiting Documents">Awaiting Documents</SelectItem>
                                <SelectItem value="Pending Review">Pending Review</SelectItem>
                                <SelectItem value="In Review">In Review</SelectItem>
                                <SelectItem value="Biometrics Required">Biometrics Required</SelectItem>
                                <SelectItem value="Awaiting Decision">Awaiting Decision</SelectItem>
                                <SelectItem value="Approved">Approved</SelectItem>
                                <SelectItem value="Rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <label className="block text-xs text-muted-foreground mb-1">From</label>
                        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9" />
                    </div>
                    <div>
                        <label className="block text-xs text-muted-foreground mb-1">To</label>
                        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9" />
                    </div>
                    <div className="md:ml-auto">
                        <Button variant="outline" onClick={() => { setStatusFilter('__ALL__'); setDateFrom(''); setDateTo(''); }}>Clear Filters</Button>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Client</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Priority</TableHead>
                                <TableHead>Submitted On</TableHead>
                                <TableHead>Assigned To</TableHead>
<TableHead><span className="sr-only">Actions</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredApps.map((app) => (
                                <TableRow key={app.id} className="cursor-pointer" onClick={() => handleOpenView(app)}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar>
                                                <AvatarImage src={app.client.avatar} alt={app.client.name} />
                                                <AvatarFallback>{app.client.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                                            </Avatar>
                                            <div className="font-medium">{app.client.name}</div>
                                        </div>
                                    </TableCell>
                                    <TableCell>{app.type}</TableCell>
                                    <TableCell>
                                        <Badge variant={getStatusBadgeVariant(app.status)}>{app.status}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={getPriorityBadgeVariant(app.priority)}>{app.priority}</Badge>
                                    </TableCell>
                                    <TableCell>{app.submitted}</TableCell>
                                    <TableCell>
                                        {app.assignedTo ? (
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6">
                                                    <AvatarImage src={app.assignedTo.avatar} alt={app.assignedTo.name} />
                                                    <AvatarFallback>{app.assignedTo.name.split(' ').map((n: string) => n[0]).join('')}</AvatarFallback>
                                                </Avatar>
                                                <span>{app.assignedTo.name}</span>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground">Unassigned</span>
                                        )}
                                    </TableCell>
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onClick={() => { setSelectedApp(app); setIsViewOpen(true); }}>View Application</DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => { setSelectedApp(app); setStatusToUpdate(app.status); setIsStatusOpen(true); }}>Update Status</DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => { setSelectedApp(app); setAssigneeToUpdate(app.assignedTo || null); setIsAssignOpen(true); }}>Assign to Team</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>

        {/* New Application Modal */}
        <Dialog open={isNewOpen} onOpenChange={setIsNewOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>New Application</DialogTitle>
                    <DialogDescription>Create a new application and assign it.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <label className="text-sm font-medium">Client Name</label>
                        <input className="mt-1 w-full border rounded p-2" value={newClientName} onChange={(e) => setNewClientName(e.target.value)} placeholder="e.g., John Doe" />
                    </div>
                    <div>
                        <label className="text-sm font-medium">Application Type</label>
                        <Select value={newAppType} onValueChange={setNewAppType}>
                            <SelectTrigger className="w-full"><SelectValue placeholder="Select type" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Work Permit">Work Permit</SelectItem>
                                <SelectItem value="Study Permit">Study Permit</SelectItem>
                                <SelectItem value="Permanent Residency">Permanent Residency</SelectItem>
                                <SelectItem value="Visitor Visa">Visitor Visa</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <label className="text-sm font-medium">Priority</label>
                        <Select value={newPriority} onValueChange={(v: 'High'|'Medium'|'Low') => setNewPriority(v)}>
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="High">High</SelectItem>
                                <SelectItem value="Medium">Medium</SelectItem>
                                <SelectItem value="Low">Low</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <label className="text-sm font-medium">Assign To</label>
                        <Select value={newAssigneeId} onValueChange={setNewAssigneeId}>
                            <SelectTrigger className="w-full"><SelectValue placeholder="Select team member" /></SelectTrigger>
                            <SelectContent>
                                {teamMembers.map(m => (
                                    <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsNewOpen(false)}>Cancel</Button>
                    <Button onClick={() => {
                        if (!newClientName) return;
                        const assignee = teamMembers.find(m => m.id.toString() === newAssigneeId) || null;
                        const id = Date.now();
                        const today = new Date();
                        const submitted = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
                        const avatar = `https://i.pravatar.cc/150?u=app-${encodeURIComponent(newClientName)}`;
                        const newApp = {
                            id,
                            client: { id, name: newClientName, avatar },
                            type: newAppType,
                            status: 'New',
                            priority: newPriority,
                            submitted,
                            assignedTo: assignee,
                            description: ''
                        } as ApplicationExt;
                        addApplication(newApp);
                        setIsNewOpen(false);
                        setNewClientName('');
                        setNewAppType('Work Permit');
                        setNewPriority('Medium');
                        setNewAssigneeId('');
                        setSelectedApp(newApp);
                        setIsViewOpen(true);
                    }}>Create</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        {/* View Application Modal */}
        <Dialog open={isViewOpen} onOpenChange={(open) => { setIsViewOpen(open); if (!open) { setNewNote(''); setNewDoc(''); } }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Application Details</DialogTitle>
                </DialogHeader>
                {selectedApp && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3">
                            <Avatar>
                                <AvatarImage src={selectedApp.client.avatar} alt={selectedApp.client.name} />
                                <AvatarFallback>{selectedApp.client.name.split(' ').map((n: string) => n[0]).join('')}</AvatarFallback>
                            </Avatar>
                            <div>
                                <div className="font-bold text-lg">{selectedApp.client.name}</div>
                                <div className="text-muted-foreground text-sm">{selectedApp.type}</div>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <div className="text-xs text-muted-foreground mb-1">Status</div>
                                <div className="flex items-center gap-2">
                                    <Badge variant={getStatusBadgeVariant(selectedApp.status)}>{selectedApp.status}</Badge>
                                    <Select value={editStatus} onValueChange={setEditStatus}>
                                        <SelectTrigger className="w-[220px]"><SelectValue placeholder="Update status" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="New">New</SelectItem>
                                            <SelectItem value="Profile Setup">Profile Setup</SelectItem>
                                            <SelectItem value="Awaiting Documents">Awaiting Documents</SelectItem>
                                            <SelectItem value="Pending Review">Pending Review</SelectItem>
                                            <SelectItem value="In Review">In Review</SelectItem>
                                            <SelectItem value="Biometrics Required">Biometrics Required</SelectItem>
                                            <SelectItem value="Awaiting Decision">Awaiting Decision</SelectItem>
                                            <SelectItem value="Approved">Approved</SelectItem>
                                            <SelectItem value="Rejected">Rejected</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button size="sm" onClick={() => {
                                        updateApplication(selectedApp.id, { status: editStatus });
                                        setSelectedApp({ ...selectedApp, status: editStatus });
                                    }}>Apply</Button>
                                </div>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground mb-1">Priority</div>
                                <Badge variant={getPriorityBadgeVariant(selectedApp.priority)}>{selectedApp.priority}</Badge>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground mb-1">Submitted</div>
                                <div>{selectedApp.submitted}</div>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground mb-1">Assigned To</div>
                                <div>{selectedApp.assignedTo?.name || 'Unassigned'}</div>
                            </div>
                        </div>

                        <Separator />

                        <Tabs defaultValue="overview">
                            <TabsList>
                                <TabsTrigger value="overview">Overview</TabsTrigger>
                                <TabsTrigger value="notes">Notes</TabsTrigger>
                                <TabsTrigger value="documents">Documents</TabsTrigger>
                                <TabsTrigger value="manage">Manage</TabsTrigger>
                            </TabsList>

                            <TabsContent value="overview" className="space-y-4 pt-2">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="text-sm font-medium">Next Step</label>
                                        <Input value={editNextStep} onChange={(e) => setEditNextStep(e.target.value)} placeholder="e.g., Request additional payslips" />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium">Estimated Finish</label>
                                        <Input type="date" value={editEta} onChange={(e) => setEditEta(e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium">Last Checked</label>
                                        <Input type="datetime-local" value={editLastChecked} onChange={(e) => setEditLastChecked(e.target.value)} />
                                    </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <Button variant="outline" onClick={() => syncEditorsFromApp(selectedApp)}>Reset</Button>
                                    <Button onClick={() => {
                                        updateApplication(selectedApp.id, {
                                            nextStep: editNextStep,
                                            estimatedFinish: editEta,
                                            lastChecked: editLastChecked,
                                        });
                                        setSelectedApp({ ...selectedApp, nextStep: editNextStep, estimatedFinish: editEta, lastChecked: editLastChecked });
                                    }}>Save</Button>
                                </div>
                            </TabsContent>

                            <TabsContent value="notes" className="space-y-3 pt-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Add Task Note</label>
                                    <Textarea value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="What did you check or what needs to happen next?" />
                                    <div className="flex justify-end">
                                        <Button size="sm" onClick={() => {
                                            if (!newNote.trim()) return;
                                            const note = { id: Date.now(), text: newNote.trim(), timestamp: new Date().toISOString() };
                                            const updatedNotes = [note, ...(selectedApp.notes || [])];
                                            updateApplication(selectedApp.id, { notes: updatedNotes });
                                            setSelectedApp({ ...selectedApp, notes: updatedNotes });
                                            setNewNote('');
                                        }}>Add Note</Button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="text-sm font-medium">Notes</div>
                                    <div className="space-y-2 max-h-48 overflow-auto">
                                        {(selectedApp?.notes || []).map((n: any) => (
                                            <div key={n.id} className="p-2 rounded border">
                                                <div className="text-sm">{n.text}</div>
                                                <div className="text-xs text-muted-foreground">{new Date(n.timestamp).toLocaleString()}</div>
                                            </div>
                                        ))}
                                        {(!selectedApp?.notes || selectedApp.notes.length === 0) && (
                                            <div className="text-sm text-muted-foreground">No notes yet.</div>
                                        )}
                                    </div>
                                </div>
                            </TabsContent>

                            <TabsContent value="documents" className="space-y-3 pt-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Add Document (title)</label>
                                    <div className="flex gap-2">
                                        <Input value={newDoc} onChange={(e) => setNewDoc(e.target.value)} placeholder="e.g., Passport Scan" />
                                        <Button onClick={() => {
                                            if (!newDoc.trim()) return;
                                            const doc = { id: Date.now(), title: newDoc.trim(), status: 'Uploaded' };
                                            const updatedDocs = [doc, ...(selectedApp.documents || [])];
                                            updateApplication(selectedApp.id, { documents: updatedDocs });
                                            setSelectedApp({ ...selectedApp, documents: updatedDocs });
                                            setNewDoc('');
                                        }}>Add</Button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="text-sm font-medium">Submitted Documents</div>
                                    <div className="space-y-2 max-h-48 overflow-auto">
                                        {(selectedApp?.documents || []).map((d: any) => (
                                            <div key={d.id} className="p-2 rounded border flex items-center justify-between">
                                                <div>
                                                    <div className="text-sm font-medium">{d.title}</div>
                                                    <div className="text-xs text-muted-foreground">{d.status || 'Uploaded'}</div>
                                                </div>
                                                <Badge variant="secondary">{d.status || 'Uploaded'}</Badge>
                                            </div>
                                        ))}
                                        {(!selectedApp?.documents || selectedApp.documents.length === 0) && (
                                            <div className="text-sm text-muted-foreground">No documents added here yet.</div>
                                        )}
                                    </div>
                                </div>
                            </TabsContent>

                            <TabsContent value="manage" className="space-y-4 pt-2">
                                <div className="text-sm text-muted-foreground">Quick actions</div>
                                <div className="flex flex-wrap gap-2">
                                    <Button variant="secondary" onClick={() => {
                                        const now = new Date().toISOString();
                                        setEditLastChecked(now.slice(0,16));
                                        updateApplication(selectedApp.id, { lastChecked: now });
                                        setSelectedApp({ ...selectedApp, lastChecked: now });
                                    }}>Mark Checked Now</Button>
                                    <Button variant="secondary" onClick={() => {
                                        const followUp = new Date();
                                        followUp.setDate(followUp.getDate() + 7);
                                        const dateStr = followUp.toISOString().slice(0,10);
                                        setEditEta(dateStr);
                                    }}>Set ETA +7d</Button>
                                    <Button variant="secondary" onClick={() => {
                                        setEditNextStep('Follow up with client on missing docs');
                                    }}>Set Next Step Template</Button>
                                </div>
                            </TabsContent>
                        </Tabs>

                        <div className="flex justify-end gap-2">
                            <Button onClick={() => setIsViewOpen(false)}>Close</Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>

        {/* Update Status Modal */}
        <Dialog open={isStatusOpen} onOpenChange={setIsStatusOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Update Application Status</DialogTitle>
                </DialogHeader>
                {selectedApp && (
                    <div className="space-y-4">
                        <Select value={statusToUpdate} onValueChange={setStatusToUpdate}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select new status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="New">New</SelectItem>
                                <SelectItem value="Profile Setup">Profile Setup</SelectItem>
                                <SelectItem value="Awaiting Documents">Awaiting Documents</SelectItem>
                                <SelectItem value="Pending Review">Pending Review</SelectItem>
                                <SelectItem value="In Review">In Review</SelectItem>
                                <SelectItem value="Biometrics Required">Biometrics Required</SelectItem>
                                <SelectItem value="Awaiting Decision">Awaiting Decision</SelectItem>
                                <SelectItem value="Approved">Approved</SelectItem>
                                <SelectItem value="Rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsStatusOpen(false)}>Cancel</Button>
                    <Button disabled={!selectedApp} onClick={() => {
                        if (!selectedApp) return;
                        updateApplication(selectedApp.id, { status: statusToUpdate || selectedApp.status });
                        setSelectedApp({ ...selectedApp, status: statusToUpdate || selectedApp.status });
                        setIsStatusOpen(false);
                    }}>Update Status</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        {/* Assign to Team Modal */}
        <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Assign to Team Member</DialogTitle>
                </DialogHeader>
                {selectedApp && (
                    <div className="space-y-4">
                        <Select value={assigneeToUpdate?.id?.toString() || ''} onValueChange={(id) => setAssigneeToUpdate(teamMembers.find(m => m.id.toString() === id) || null)}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select team member" />
                            </SelectTrigger>
                            <SelectContent>
                                {teamMembers.map(member => (
    <SelectItem key={member.id} value={member.id.toString()}>{member.name}</SelectItem>
))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAssignOpen(false)}>Cancel</Button>
                    <Button disabled={!selectedApp} onClick={() => {
                        if (!selectedApp) return;
                        updateApplication(selectedApp.id, { assignedTo: assigneeToUpdate || selectedApp.assignedTo });
                        setSelectedApp({ ...selectedApp, assignedTo: assigneeToUpdate || selectedApp.assignedTo });
                        setIsAssignOpen(false);
                    }}>Assign</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        </>
    );
}

