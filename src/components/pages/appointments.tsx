
'use client';
import { useState, useMemo } from 'react';
import { PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useGlobalData } from '@/context/GlobalDataContext';
import { format, isPast, isFuture, isSameDay, startOfDay } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Input } from '../ui/input';
import { useToast } from '@/hooks/use-toast';
import { Textarea } from '../ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Appointment = ReturnType<typeof useGlobalData>['appointments'][0];

const AppointmentCard = ({ appointment }: { appointment: Appointment }) => {
    return (
        <li className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
            <div className="flex items-center gap-4">
                <Avatar className="h-10 w-10">
                    <AvatarImage src={appointment.avatar} />
                    <AvatarFallback>{appointment.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div>
                    <p className="font-semibold">{appointment.name}</p>
                    <p suppressHydrationWarning className="text-sm text-muted-foreground">{format(new Date(appointment.dateTime), "MMMM d, yyyy 'at' h:mm a")}</p>
                </div>
            </div>
            <div className="flex items-center gap-4">
                <Badge variant="outline">{appointment.type}</Badge>
                <Button variant="ghost" size="sm">Details</Button>
            </div>
        </li>
    );
};

export function AppointmentsPage() {
    const { toast } = useToast();
    const { appointments, clients, leads, teamMembers, addAppointment } = useGlobalData();
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
    const [isScheduling, setIsScheduling] = useState(false);
    // Scheduling form state
    const [participantType, setParticipantType] = useState<'Client' | 'Lead' | 'Team' | 'Other'>('Client');
    const [schedClientId, setSchedClientId] = useState<string | undefined>(undefined);
    const [schedLeadId, setSchedLeadId] = useState<string | undefined>(undefined);
    const [schedTeamId, setSchedTeamId] = useState<string | undefined>(undefined);
    const [schedOtherName, setSchedOtherName] = useState<string>('');
    const [schedDate, setSchedDate] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));
    const [schedTime, setSchedTime] = useState<string>('10:00');
    const [schedType, setSchedType] = useState<string>('Consultation');
    const [schedTopic, setSchedTopic] = useState<string>('');
    const [schedNotes, setSchedNotes] = useState<string>('');

    // ICS export helper
    const exportICS = () => {
        const { name: displayName } = getChosenParticipant();
        if (!displayName) {
            toast({ title: 'Select a participant', description: 'Choose who this appointment is with before exporting.' });
            return;
        }
        const start = new Date(`${schedDate}T${schedTime}:00Z`);
        const end = new Date(start.getTime() + 60 * 60 * 1000); // 1h default
        const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        const uid = `${Date.now()}@herucrm.local`;
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//HeruCRM//Appointments//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            `UID:${uid}`,
            `DTSTAMP:${fmt(new Date())}`,
            `DTSTART:${fmt(start)}`,
            `DTEND:${fmt(end)}`,
            `SUMMARY:${schedType}: ${displayName}${schedTopic ? ' - ' + schedTopic : ''}`,
            `DESCRIPTION:${schedNotes?.replace(/\n/g, '\\n') ?? ''}`,
            'END:VEVENT',
            'END:VCALENDAR',
        ].join('\r\n');
        const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${displayName}-${schedType}-${schedDate}.ics`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast({ title: 'ICS downloaded', description: 'Open the file to add it to your calendar.' });
    };

    const { upcomingAppointments, pastAppointments, appointmentDates } = useMemo(() => {
        const upcoming = appointments
            .filter(a => isFuture(new Date(a.dateTime)))
            .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
        
        const past = appointments
            .filter(a => isPast(new Date(a.dateTime)))
            .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
        
        const appointmentDates = appointments.map(a => new Date(a.dateTime));

        return { upcomingAppointments: upcoming, pastAppointments: past, appointmentDates };
    }, [appointments]);

    // Monthly categories summary (distinct appointment types per month)
    const monthlyCategories = useMemo(() => {
        const map = new Map<string, Set<string>>();
        for (const a of appointments) {
            const d = new Date(a.dateTime);
            const key = format(d, 'yyyy-MM');
            if (!map.has(key)) map.set(key, new Set<string>());
            map.get(key)!.add(a.type);
        }
        // Convert to sorted array by month descending
        const entries = Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
        return entries.map(([key, set]) => ({
            key,
            label: format(new Date(key + '-01T00:00:00'), 'MMMM yyyy'),
            categories: Array.from(set.values()).sort(),
        }));
    }, [appointments]);

    const appointmentsForSelectedDate = useMemo(() => {
        if (!selectedDate) return [];
        return appointments
            .filter(a => isSameDay(new Date(a.dateTime), selectedDate))
            .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    }, [selectedDate, appointments]);

    // Helper to resolve chosen participant info
    const getChosenParticipant = () => {
        if (participantType === 'Client') {
            const client = clients.find(c => c.id.toString() === schedClientId!);
            return client ? { id: client.id, name: client.name, avatar: client.avatar } : { id: undefined, name: '', avatar: '' };
        }
        if (participantType === 'Lead') {
            const lead = leads.find(l => l.id.toString() === schedLeadId!);
            // Leads may not have avatar; use placeholder
            return lead ? { id: lead.id, name: lead.name, avatar: lead.avatar || 'https://i.pravatar.cc/150?u=lead' } : { id: undefined, name: '', avatar: '' };
        }
        if (participantType === 'Team') {
            const member = teamMembers.find(t => t.id.toString() === schedTeamId!);
            return member ? { id: member.id, name: member.name, avatar: member.avatar } : { id: undefined, name: '', avatar: '' };
        }
        // Other
        const name = schedOtherName.trim();
        return { id: undefined, name, avatar: 'https://i.pravatar.cc/150?u=other' };
    };

    const handleScheduleAppointment = () => {
        // Validate participant selection
        const { id: partId, name: displayName, avatar } = getChosenParticipant();
        if (!displayName) {
            toast({ title: 'Select a participant', description: 'Please choose who this appointment is with.' });
            return;
        }
        const dt = new Date(`${schedDate}T${schedTime}:00`);
        const appt = {
            id: Date.now(),
            clientId: participantType === 'Client' && partId ? partId : 0,
            name: displayName,
            dateTime: dt.toISOString(),
            type: schedType,
            avatar,
            status: dt.getTime() > Date.now() ? 'Upcoming' as const : 'Completed' as const,
            participantType,
            participantId: partId,
            topic: schedTopic || undefined,
        } as const;
        addAppointment(appt);
        toast({
            title: 'Appointment Scheduled!',
            description: 'The appointment has been added to your calendar.',
        });
        // reset minimal state and close
        setIsScheduling(false);
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold font-headline text-foreground">Appointments</h1>
                 <Dialog open={isScheduling} onOpenChange={setIsScheduling}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Schedule Appointment
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>New Appointment</DialogTitle>
                            <DialogDescription>Schedule a new appointment with a client.</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="participant-type">With</Label>
                                <Select onValueChange={(v) => setParticipantType(v as any)} value={participantType}>
                                    <SelectTrigger id="participant-type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Client">Client</SelectItem>
                                        <SelectItem value="Lead">Lead</SelectItem>
                                        <SelectItem value="Team">Team Member</SelectItem>
                                        <SelectItem value="Other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            {participantType === 'Client' && (
                                <div className="space-y-2">
                                    <Label htmlFor="client-select">Client</Label>
                                    <Select onValueChange={setSchedClientId} value={schedClientId}>
                                        <SelectTrigger id="client-select">
                                            <SelectValue placeholder="Select a client" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {clients.map(client => (
                                                <SelectItem key={client.id} value={client.id.toString()}>{client.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            {participantType === 'Lead' && (
                                <div className="space-y-2">
                                    <Label htmlFor="lead-select">Lead</Label>
                                    <Select onValueChange={setSchedLeadId} value={schedLeadId}>
                                        <SelectTrigger id="lead-select">
                                            <SelectValue placeholder="Select a lead" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {leads.map(lead => (
                                                <SelectItem key={lead.id} value={lead.id.toString()}>{lead.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            {participantType === 'Team' && (
                                <div className="space-y-2">
                                    <Label htmlFor="team-select">Team Member</Label>
                                    <Select onValueChange={setSchedTeamId} value={schedTeamId}>
                                        <SelectTrigger id="team-select">
                                            <SelectValue placeholder="Select a team member" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {teamMembers.map(tm => (
                                                <SelectItem key={tm.id} value={tm.id.toString()}>{tm.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            {participantType === 'Other' && (
                                <div className="space-y-2">
                                    <Label htmlFor="other-name">Name</Label>
                                    <Input id="other-name" placeholder="Enter name" value={schedOtherName} onChange={(e) => setSchedOtherName(e.target.value)} />
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="date">Date</Label>
                                    <Input id="date" type="date" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="time">Time</Label>
                                    <Input id="time" type="time" value={schedTime} onChange={(e) => setSchedTime(e.target.value)} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="type-select">Appointment Type</Label>
                                <Select onValueChange={setSchedType} value={schedType}>
                                    <SelectTrigger id="type-select">
                                        <SelectValue placeholder="Select a type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Consultation">Consultation</SelectItem>
                                        <SelectItem value="Document Review">Document Review</SelectItem>
                                        <SelectItem value="Follow-up">Follow-up</SelectItem>
                                        <SelectItem value="Initial Meeting">Initial Meeting</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="topic">Topic</Label>
                                <Input id="topic" placeholder="e.g. Work Permit strategy" value={schedTopic} onChange={(e) => setSchedTopic(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="notes">Notes</Label>
                                <Textarea id="notes" placeholder="Optional notes for the appointment..." value={schedNotes} onChange={(e) => setSchedNotes(e.target.value)} />
                            </div>
                        </div>
                        <DialogFooter className="gap-2">
                            <Button variant="outline" onClick={exportICS}>Download .ics</Button>
                            <div className="flex-1" />
                            <Button variant="outline" onClick={() => setIsScheduling(false)}>Cancel</Button>
                            <Button onClick={handleScheduleAppointment}>Schedule</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="font-headline">
                                {selectedDate ? `Appointments for ${format(selectedDate, 'PPP')}` : 'All Appointments'}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {appointmentsForSelectedDate.length > 0 ? (
                                <ul className="space-y-2">{appointmentsForSelectedDate.map(appt => <AppointmentCard key={appt.id} appointment={appt} />)}</ul>
                            ) : (
                                <p className="text-muted-foreground p-4 text-center">No appointments scheduled for this day.</p>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="font-headline">Appointment Categories by Month</CardTitle>
                            <CardDescription>Distinct categories scheduled in each month</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {monthlyCategories.length === 0 ? (
                                <p className="text-muted-foreground">No appointments yet.</p>
                            ) : (
                                monthlyCategories.map(m => (
                                    <div key={m.key} className="space-y-2">
                                        <div className="text-sm font-semibold text-foreground/80">{m.label}</div>
                                        <div className="flex flex-wrap gap-2">
                                            {m.categories.map(cat => (
                                                <Badge key={cat} variant="secondary">{cat}</Badge>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>
                 <div className="lg:col-span-1">
                    <Card>
                         <CardContent className="p-2">
                             <Calendar
                                mode="single"
                                selected={selectedDate}
                                onSelect={setSelectedDate}
                                className="rounded-md"
                                modifiers={{
                                    hasAppointment: appointmentDates,
                                }}
                                modifiersClassNames={{
                                    hasAppointment: 'has-appointment',
                                }}
                                />
                         </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
