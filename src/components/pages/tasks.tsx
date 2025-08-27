
'use client';
import { useEffect, useState } from 'react';
import { MoreHorizontal, PlusCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { format, isSameDay, isBefore, startOfDay } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { useGlobalData } from '@/context/GlobalDataContext';
import { useToast } from '@/hooks/use-toast';
import type { Task } from '@/lib/data';

export function TasksPage() {
    const { tasks, addTask, clients, leads, teamMembers, userProfile, updateTask } = useGlobalData();
    const { toast } = useToast();
    
    // Debug render log
    useEffect(() => {
        try { console.log('[TasksPage] render. tasks length:', tasks.length); } catch {}
    }, [tasks]);

    const [statusFilter, setStatusFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');
    const [dueFilter, setDueFilter] = useState<'all' | 'today' | 'due'>('all');
    const [assigneeScope, setAssigneeScope] = useState<'all'|'mine'>('all');
    
    const [isAddDialogOpen, setAddDialogOpen] = useState(false);
    const [isViewDialogOpen, setViewDialogOpen] = useState(false);
    const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
    const [newTaskTitle, setNewTaskTitle] = useState("");
    const [newTaskDescription, setNewTaskDescription] = useState("");
    const [newTaskClient, setNewTaskClient] = useState("");
    const [newTaskAssignee, setNewTaskAssignee] = useState("");
    const [newTaskDueDate, setNewTaskDueDate] = useState("");
    const [newTaskPriority, setNewTaskPriority] = useState<Task['priority']>('Medium');

    const handleAddTask = () => {
        if (!newTaskTitle || !newTaskClient || !newTaskAssignee || !newTaskDueDate) {
            toast({ title: 'Error', description: 'Please fill out all fields.', variant: 'destructive' });
            return;
        }

        // newTaskClient is encoded as `${type}:${id}` where type in ['client','lead']
        const [selType, selIdStr] = newTaskClient.split(':');
        const selId = Number(selIdStr);
        const assignee = teamMembers.find(m => m.id.toString() === newTaskAssignee);

        if (!assignee || !selType || Number.isNaN(selId)) {
            toast({ title: 'Error', description: 'Selected client/lead or assignee not found.', variant: 'destructive' });
            return;
        }

        // Build the related party payload into the existing task.client field
        let related = null as null | { id: number; name: string; avatar: string };
        if (selType === 'client') {
            const c = clients.find(x => x.id === selId);
            if (c) related = { id: c.id, name: c.name, avatar: c.avatar };
        } else if (selType === 'lead') {
            const l = leads.find(x => x.id === selId);
            if (l) related = { id: l.id, name: l.name, avatar: l.avatar || `https://i.pravatar.cc/150?u=lead-${l.id}` };
        }

        if (!related) {
            toast({ title: 'Error', description: 'Could not resolve selected client/lead.', variant: 'destructive' });
            return;
        }

        const newTask: Task = {
            id: Date.now(),
            title: newTaskTitle,
            description: newTaskDescription,
            client: related,
            assignedTo: { name: assignee.name, avatar: assignee.avatar },
            dueDate: newTaskDueDate,
            priority: newTaskPriority,
            status: 'To Do',
        };

        try { console.log('[TasksPage] addTask()', newTask); } catch {}
        addTask(newTask);
        setAddDialogOpen(false);
        setNewTaskTitle('');
        setNewTaskDescription('');
        setNewTaskClient('');
        setNewTaskAssignee('');
        setNewTaskDueDate('');
        setNewTaskPriority('Medium');
        toast({ title: 'Success', description: 'Task added successfully.' });
    };

    const getPriorityBadgeVariant = (priority: string) => {
        switch (priority.toLowerCase()) {
            case 'high': return 'destructive';
            case 'medium': return 'warning';
            case 'low': return 'secondary';
            default: return 'default';
        }
    };

    const getStatusBadgeVariant = (status: string) => {
        switch (status.toLowerCase()) {
            case 'completed': return 'success';
            case 'in progress': return 'info';
            case 'to do': return 'warning';
            default: return 'secondary';
        }
    };

    const openTask = (taskId: number) => {
        setSelectedTaskId(taskId);
        setViewDialogOpen(true);
    };

    const selectedTask = selectedTaskId != null ? tasks.find(t => t.id === selectedTaskId) || null : null;

    const handleMarkComplete = () => {
        if (selectedTaskId == null) return;
        updateTask(selectedTaskId, { status: 'Completed' as any });
        toast({ title: 'Task Updated', description: 'Marked as Completed.' });
    };

    const handleStatusChange = (newStatus: 'To Do' | 'In Progress' | 'Completed') => {
        if (selectedTaskId == null) return;
        updateTask(selectedTaskId, { status: newStatus });
        toast({ title: 'Task Updated', description: `Status set to ${newStatus}.` });
    };

    const filteredTasks = tasks.filter(task => {
        const statusMatch = statusFilter === 'all' || task.status.toLowerCase() === statusFilter.toLowerCase();
        const priorityMatch = priorityFilter === 'all' || task.priority.toLowerCase() === priorityFilter.toLowerCase();
        const assigneeMatch = assigneeScope === 'all' || (userProfile ? task.assignedTo.name === userProfile.name : true);
        // Due date filter
        const today = new Date();
        const taskDue = new Date(task.dueDate);
        const isToday = isSameDay(taskDue, today);
        const isOverdue = isBefore(startOfDay(taskDue), startOfDay(today));
        const dueMatch =
            dueFilter === 'all' ? true :
            dueFilter === 'today' ? isToday :
            /* due */ (isToday || isOverdue);

        return statusMatch && priorityMatch && assigneeMatch && dueMatch;
    });

    return (
        <>
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-center">
                        <CardTitle className="font-headline">All Tasks</CardTitle>
                        <Button onClick={() => setAddDialogOpen(true)}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            New Task
                        </Button>
                    </div>
                    <div className="flex gap-4 pt-4">
                        <Select value={assigneeScope} onValueChange={(v: 'all'|'mine') => setAssigneeScope(v)}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Assignee scope" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Tasks</SelectItem>
                                <SelectItem value="mine">My Tasks</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Filter by status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="To Do">To Do</SelectItem>
                                <SelectItem value="In Progress">In Progress</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                            </SelectContent>
                        </Select>
                         <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Filter by priority" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priorities</SelectItem>
                                <SelectItem value="High">High</SelectItem>
                                <SelectItem value="Medium">Medium</SelectItem>
                                <SelectItem value="Low">Low</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={dueFilter} onValueChange={(v: 'all' | 'today' | 'due') => setDueFilter(v)}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Filter by due date" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Dates</SelectItem>
                                <SelectItem value="today">Today</SelectItem>
                                <SelectItem value="due">Due (Today or Earlier)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Task</TableHead>
                                    <TableHead>Client/Lead</TableHead>
                                    <TableHead>Assigned To</TableHead>
                                    <TableHead>Due Date</TableHead>
                                    <TableHead>Priority</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead><span className="sr-only">Actions</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredTasks.map((task) => (
                                    <TableRow key={task.id} className="cursor-pointer" onClick={() => openTask(task.id)}>
                                        <TableCell>
                                            <div className="font-medium">{task.title}</div>
                                            {task.description && <p className="text-sm text-muted-foreground truncate max-w-xs">{task.description}</p>}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarImage src={task.client.avatar} alt={task.client.name} />
                                                    <AvatarFallback>{task.client.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                                                </Avatar>
                                                <div className="font-medium">{task.client.name}</div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarImage src={task.assignedTo.avatar} alt={task.assignedTo.name} />
                                                    <AvatarFallback>{task.assignedTo.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                                                </Avatar>
                                                <div className="font-medium">{task.assignedTo.name}</div>
                                            </div>
                                        </TableCell>
                                        <TableCell suppressHydrationWarning>{format(new Date(task.dueDate), 'PP')}</TableCell>
                                        <TableCell>
                                            <Badge variant={getPriorityBadgeVariant(task.priority)}>{task.priority}</Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={getStatusBadgeVariant(task.status)}>{task.status}</Badge>
                                        </TableCell>
                                        <TableCell onClick={(e) => e.stopPropagation()}>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => openTask(task.id)}>View Task</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => { setSelectedTaskId(task.id); handleStatusChange('Completed'); }}>Mark as Complete</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => openTask(task.id)}>Edit Task</DropdownMenuItem>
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

            <Dialog open={isAddDialogOpen} onOpenChange={setAddDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Task</DialogTitle>
                        <DialogDescription>Assign a new task to a team member.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="task-title">Task Title</Label>
                            <Input id="task-title" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="e.g., Follow up on RFE" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="task-description">Description / Notes</Label>
                            <Textarea id="task-description" value={newTaskDescription} onChange={(e) => setNewTaskDescription(e.target.value)} placeholder="Add more details about the task..." />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="task-client">Client or Lead</Label>
                                <Select value={newTaskClient} onValueChange={setNewTaskClient}>
                                    <SelectTrigger id="task-client"><SelectValue placeholder="Select a client or lead" /></SelectTrigger>
                                    <SelectContent>
                                        {clients.map(client => (
                                            <SelectItem key={`client-${client.id}`} value={`client:${client.id}`}>[Client] {client.name}</SelectItem>
                                        ))}
                                        {leads.map(lead => (
                                            <SelectItem key={`lead-${lead.id}`} value={`lead:${lead.id}`}>[Lead] {lead.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="task-assignee">Assign To</Label>
                                <Select value={newTaskAssignee} onValueChange={setNewTaskAssignee}>
                                    <SelectTrigger id="task-assignee"><SelectValue placeholder="Select a team member" /></SelectTrigger>
                                    <SelectContent>{teamMembers.map(member => (<SelectItem key={member.id} value={member.id.toString()}>{member.name}</SelectItem>))}</SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="task-due-date">Due Date</Label>
                                <Input id="task-due-date" type="date" value={newTaskDueDate} onChange={(e) => setNewTaskDueDate(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="task-priority">Priority</Label>
                                <Select value={newTaskPriority} onValueChange={(v: Task['priority']) => setNewTaskPriority(v)}>
                                    <SelectTrigger id="task-priority"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="High">High</SelectItem>
                                        <SelectItem value="Medium">Medium</SelectItem>
                                        <SelectItem value="Low">Low</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleAddTask}>Add Task</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* View/Edit Task Dialog */}
            <Dialog open={isViewDialogOpen} onOpenChange={setViewDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Task Details</DialogTitle>
                        <DialogDescription>View and update task status.</DialogDescription>
                    </DialogHeader>
                    {selectedTask && (
                        <div className="space-y-4 py-2">
                            <div>
                                <div className="text-sm text-muted-foreground">Title</div>
                                <div className="font-medium">{selectedTask.title}</div>
                            </div>
                            {selectedTask.description && (
                                <div>
                                    <div className="text-sm text-muted-foreground">Description</div>
                                    <div className="whitespace-pre-wrap">{selectedTask.description}</div>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="text-sm text-muted-foreground">Client/Lead</div>
                                    <div className="font-medium">{selectedTask.client.name}</div>
                                </div>
                                <div>
                                    <div className="text-sm text-muted-foreground">Assigned To</div>
                                    <div className="font-medium">{selectedTask.assignedTo.name}</div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="text-sm text-muted-foreground">Due Date</div>
                                    <div className="font-medium" suppressHydrationWarning>{format(new Date(selectedTask.dueDate), 'PP')}</div>
                                </div>
                                <div>
                                    <div className="text-sm text-muted-foreground">Priority</div>
                                    <div className="font-medium">{selectedTask.priority}</div>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="task-status">Status</Label>
                                <Select value={selectedTask.status} onValueChange={(v: 'To Do' | 'In Progress' | 'Completed') => handleStatusChange(v)}>
                                    <SelectTrigger id="task-status"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="To Do">To Do</SelectItem>
                                        <SelectItem value="In Progress">In Progress</SelectItem>
                                        <SelectItem value="Completed">Completed</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewDialogOpen(false)}>Close</Button>
                        <Button onClick={handleMarkComplete}>Mark as Complete</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
