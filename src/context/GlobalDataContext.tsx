'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
// Firebase is completely disabled in offline mode
// All Firebase logic removed. Only offline logic remains.

import {
    clients as staticClients,
    teamMembers as staticTeamMembers,
    tasksData as staticTasks,
    appointmentsData as staticAppointments,
    invoicesData as staticInvoices,
    notifications as staticNotifications,
    leadsData as staticLeads,
    clientLeadsData as staticClientLeads,
    applicationsData as staticApplications,
    type Client,
    type TeamMember,
    type Task,
    type Appointment,
    type Invoice,
    type Notification,
    type Lead,
    type ClientLead,
    type ConnectionRequest
} from '@/lib/data';

// Type for User when Firebase is disabled
type User = any;

// Define a unified UserProfile type
export type UserProfile = (Client | TeamMember) & { authRole: 'admin' | 'lawyer' | 'client' | 'superadmin' };

type ClientInvitation = {
    email: string;
    invitingLawyerId: number;
}

// ===== Application extended types (module scope) =====
type BaseApplication = typeof staticApplications[number];
export type ApplicationNote = { id: number; text: string; timestamp: string };
export type ApplicationDocument = { id: number; title: string; status?: string };
// Ensure client includes an id and allow assignedTo to be nullable to support Unassigned state
export type ApplicationExt = Omit<BaseApplication, 'client' | 'assignedTo'> & {
    client: { id: number; name: string; avatar: string };
    assignedTo?: TeamMember | null;
    nextStep?: string;
    estimatedFinish?: string;
    lastChecked?: string;
    notes?: ApplicationNote[];
    documents?: ApplicationDocument[];
};

// ===== Shared RBAC type exports (tenant-scoped) =====
export type PermissionKey = 'viewManageTeam' | 'financials' | 'deleteExport' | 'highLevelSettings' | 'editData' | 'viewData';
export type RoleKey = 'Admin' | 'Standard User' | 'Viewer';
export type RolePermissions = Record<RoleKey, Record<PermissionKey, boolean | 'view-only'>>;

interface GlobalDataContextType {
    userProfile: UserProfile | null;
    loading: boolean;
    login: (email: string, pass: string) => Promise<UserProfile | null>;
    logout: () => Promise<void>;
    register: (details: {
    role: 'client' | 'lawyer',
    password?: string,
    fullName?: string,
    email?: string,
    termsAgreed: boolean,
    marketingConsent?: boolean,
    firmName?: string,
    firmAction?: 'register' | 'activation' | 'request_activation',
    serviceLanguages?: string[],
    address?: string,
    website?: string,
    numberOfEmployees?: string,
    idCardUrl?: string,
    idCard?: any
}, connectedLawyerId?: number | null) => Promise<UserProfile | null>;
    sendPasswordReset: (email: string) => Promise<void>;
    updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
    teamMembers: TeamMember[];
    clients: Client[];
    tasks: Task[];
    appointments: Appointment[];
    invoicesData: Invoice[];
    notifications: Notification[];
    leads: Lead[];
    clientLeads: ClientLead[];
    applications: ApplicationExt[];
    addClientLead: (lead: ClientLead) => void;
    updateClientLead: (updatedLead: ClientLead) => void;
    addLead: (lead: Lead) => void;
    updateLead: (updatedLead: Lead) => void;
    convertLeadToFirm: (leadId: number) => void;
    updateTeamMember: (updatedMember: TeamMember) => void;
    addTeamMember: (member: TeamMember) => void;
    addClient: (client: Client) => void;
    updateClient: (updatedClient: Client) => void;
    addApplication: (app: ApplicationExt) => void;
    updateApplication: (id: number, updates: Partial<ApplicationExt>) => void;
    addTask: (task: Task) => void;
    updateTask: (id: number, updates: Partial<Task>) => void;
    addAppointment: (appointment: Appointment) => void;
    updateAppointment: (id: number, updates: Partial<Appointment>) => void;
    deleteAppointment: (id: number) => void;
    addNotification: (notification: Notification) => void;
    updateNotification: (id: number, updates: Partial<Notification>) => void;
    // Calendar integrations (simulated in offline mode)
    calendarIntegrations: { googleConnected: boolean; outlookConnected: boolean };
    setCalendarIntegration: (provider: 'google' | 'outlook', connected: boolean) => void;
    logos: { [key: string]: string };
    setWorkspaceLogo: (key: string, src: string | null) => void;
    // Appearance (tenant-scoped)
    theme: string; // legacy global color id (fallback)
    setTheme: (themeId: string) => void; // legacy setter (updates global fallback)
    getWorkspaceThemeId: (key: string) => string;
    setWorkspaceThemeId: (key: string, themeId: string) => void;
    getWorkspaceThemeMode: (key: string) => 'light' | 'dark' | 'system';
    setWorkspaceThemeMode: (key: string, mode: 'light' | 'dark' | 'system') => void;
    isLoaded: boolean;
    // RBAC permissions (tenant-scoped)
    getWorkspaceRolePermissions: (key: string) => RolePermissions;
    setWorkspaceRolePermissions: (key: string, perms: RolePermissions) => void;
    // Helpers for current context
    getCurrentWorkspaceKey: () => string;
    getCurrentWorkspaceRolePermissions: () => RolePermissions;
    hasPermission: (perm: PermissionKey) => boolean | 'view-only';
    can: (perm: PermissionKey) => boolean;
    sendClientInvitation: (invitation: ClientInvitation) => void;
    consumeClientInvitation: (email: string) => ClientInvitation | null;
    sendConnectionRequest: (clientId: number, request: ConnectionRequest) => void;
    getWorkspaceBackup: (key?: string) => any;
    saveDailyBackup: (key?: string) => void;
    isAutoBackupEnabled: (key?: string) => boolean;
    setAutoBackupEnabled: (key: string, enabled: boolean) => void;
    // Backup schedule (HH:mm 24h, local time)
    getBackupSchedule: (key?: string) => string;
    setBackupSchedule: (key: string, time: string) => void;
}

const GlobalDataContext = createContext<GlobalDataContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'visafor-ui-prefs';

// This component is disabled in offline mode
const AuthStateListener = ({ setAuthData }: { setAuthData: Function }) => {
    useEffect(() => {
        // In offline mode, set default values
        setAuthData({ user: null, loading: false, error: undefined });
    }, [setAuthData]);

    return null;
}

export function GlobalDataProvider({ children }: { children: ReactNode }) {
    const [authData, setAuthData] = useState<{user: User | null | undefined; loading: boolean; error: Error | undefined}>({
        user: undefined,
        loading: false, // Offline mode, no loading from Firebase
        error: undefined,
    });
    const { user, loading: authLoading } = authData;

    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [loadingProfile, setLoadingProfile] = useState(true);

    // Static data remains for now, will be replaced by Firestore queries later
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>(staticTeamMembers);
    const [clients, setClients] = useState<Client[]>(staticClients);
    const [tasks, setTasks] = useState<Task[]>(staticTasks);
    const [appointments, setAppointments] = useState<Appointment[]>(staticAppointments);
    const [invoicesData, setInvoicesData] = useState<Invoice[]>(staticInvoices);
    const [notifications, setNotifications] = useState<Notification[]>(staticNotifications);
    const [leads, setLeads] = useState<Lead[]>(staticLeads);
    const [clientLeads, setClientLeads] = useState<ClientLead[]>(staticClientLeads);
    // Application types are defined at module scope (see top of file)
    const [applications, setApplications] = useState<ApplicationExt[]>(staticApplications as ApplicationExt[]);
    const [invitations, setInvitations] = useState<ClientInvitation[]>([]);
    const [calendarIntegrations, setCalendarIntegrations] = useState<{ googleConnected: boolean; outlookConnected: boolean }>({ googleConnected: false, outlookConnected: false });

    const [logos, setLogos] = useState<{ [key: string]: string }>({});
    const [theme, setThemeState] = useState('blue'); // legacy fallback color id
    const [themePrefs, setThemePrefs] = useState<Record<string, { themeId: string; mode: 'light'|'dark'|'system' }>>({});
    const [rolePermsByWorkspace, setRolePermsByWorkspace] = useState<Record<string, RolePermissions>>({});
    const [autoBackupEnabledByWorkspace, setAutoBackupEnabledByWorkspace] = useState<Record<string, boolean>>({});
    const [backupScheduleByWorkspace, setBackupScheduleByWorkspace] = useState<Record<string, string>>({}); // 'HH:mm'
    const [isLoaded, setIsLoaded] = useState(false);
    
    const loading = authLoading || loadingProfile;
    console.log('🔄 Loading state:', { authLoading, loadingProfile, loading });

    useEffect(() => {
        const loadUserProfile = async () => {
            console.log('🔄 Loading user profile...', { user: !!user, authLoading });
            
            // In offline mode, login function sets the profile
            console.log('📱 Offline mode - login function will set profile');
            setLoadingProfile(false);
        };

        if (!authLoading) {
             loadUserProfile();
        }
       
    }, [user, authLoading]);

    const setTheme = useCallback((themeId: string) => {
        // legacy setter keeps global fallback color id
        setThemeState(themeId);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme: themeId, logos, themePrefs, rolePermsByWorkspace }));
    }, [logos, themePrefs, rolePermsByWorkspace]);

    // Appearance helpers (tenant-scoped)
    const getWorkspaceThemeId = useCallback((key: string) => {
        return themePrefs[key]?.themeId || theme;
    }, [themePrefs, theme]);

    const setWorkspaceThemeId = useCallback((key: string, themeId: string) => {
        setThemePrefs(curr => {
            const next = { ...curr, [key]: { themeId, mode: curr[key]?.mode || 'system' } };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos, themePrefs: next, rolePermsByWorkspace }));
            return next;
        });
    }, [theme, logos, rolePermsByWorkspace]);

    const getWorkspaceThemeMode = useCallback((key: string) => {
        return themePrefs[key]?.mode || 'system';
    }, [themePrefs]);

    const setWorkspaceThemeMode = useCallback((key: string, mode: 'light'|'dark'|'system') => {
        setThemePrefs(curr => {
            const next = { ...curr, [key]: { themeId: curr[key]?.themeId || theme, mode } };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos, themePrefs: next, rolePermsByWorkspace }));
            return next;
        });
        // Apply document class for dark mode immediately in client
        if (typeof document !== 'undefined') {
            const root = document.documentElement;
            if (mode === 'dark') root.classList.add('dark');
            else if (mode === 'light') root.classList.remove('dark');
            else {
                // system
                const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                root.classList.toggle('dark', prefersDark);
            }
        }
    }, [theme, logos, rolePermsByWorkspace]);
    
    const setWorkspaceLogo = useCallback((key: string, src: string | null) => {
        setLogos(currentLogos => {
            const newLogos = { ...currentLogos };
            if (src === null) {
                delete newLogos[key];
            } else {
                newLogos[key] = src;
            }
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos: newLogos, themePrefs, rolePermsByWorkspace }));
            return newLogos;
        });
    }, [theme, themePrefs, rolePermsByWorkspace]);

    const hasHydratedRef = useRef(false);
    useEffect(() => {
        try {
            const storedPrefs = localStorage.getItem(LOCAL_STORAGE_KEY);
            if (storedPrefs) {
                const { theme: storedTheme, logos: storedLogos, themePrefs: storedThemePrefs, rolePermsByWorkspace: storedRolePerms, autoBackupEnabledByWorkspace: storedAutoBackup, backupScheduleByWorkspace: storedBackupSchedule, calendarIntegrations: storedCal } = JSON.parse(storedPrefs);
                if (storedTheme) setThemeState(storedTheme);
                if (storedLogos) setLogos(storedLogos);
                if (storedThemePrefs) setThemePrefs(storedThemePrefs);
                if (storedRolePerms) setRolePermsByWorkspace(storedRolePerms);
                if (storedAutoBackup) setAutoBackupEnabledByWorkspace(storedAutoBackup);
                if (storedBackupSchedule) setBackupScheduleByWorkspace(storedBackupSchedule);
                if (storedCal) setCalendarIntegrations(storedCal);
            }
            // Load persisted data for leads and clientLeads if available
            const storedLeads = localStorage.getItem('data:leads');
            if (storedLeads) {
                try { setLeads(JSON.parse(storedLeads)); } catch {}
            }
            const storedClientLeads = localStorage.getItem('data:clientLeads');
            if (storedClientLeads) {
                try { setClientLeads(JSON.parse(storedClientLeads)); } catch {}
            }
            // Load persisted tasks if available, but MERGE on first hydration to avoid dropping tasks created pre-hydration
            const storedTasks = localStorage.getItem('data:tasks');
            if (!hasHydratedRef.current) {
                if (storedTasks) {
                    try {
                        const parsed: Task[] = JSON.parse(storedTasks);
                        setTasks(prev => {
                            // Merge by id, favoring in-memory tasks (which may include just-created ones)
                            const map = new Map<number, Task>();
                            prev.forEach(t => map.set(t.id, t));
                            parsed.forEach(t => { if (!map.has(t.id)) map.set(t.id, t); });
                            return Array.from(map.values());
                        });
                    } catch {}
                }
                // Load persisted applications
                const storedApps = localStorage.getItem('data:applications');
                if (storedApps) {
                    try {
                        const parsed: ApplicationExt[] = JSON.parse(storedApps);
                        setApplications(prev => {
                            const map = new Map<number, ApplicationExt>();
                            prev.forEach(a => map.set(a.id, a));
                            parsed.forEach(a => { if (!map.has(a.id)) map.set(a.id, a); });
                            return Array.from(map.values());
                        });
                    } catch {}
                }
                hasHydratedRef.current = true;
            }
            // Hydrate user profile (offline mode persistence)
            const storedProfile = localStorage.getItem('auth:userProfile');
            if (storedProfile) {
                try { setUserProfile(JSON.parse(storedProfile)); } catch {}
            }
        } catch (e) {
            console.warn('Failed to parse local storage prefs', e);
        } finally {
            setIsLoaded(true);
        }
    }, []);

    const addApplication = useCallback((app: ApplicationExt) => {
        setApplications(prev => [app, ...prev]);
    }, []);

    const updateApplication = useCallback((id: number, updates: Partial<ApplicationExt>) => {
        setApplications(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    }, []);

    // Persist leads and clientLeads to localStorage when they change (simple offline persistence)
    useEffect(() => {
        try { localStorage.setItem('data:leads', JSON.stringify(leads)); } catch {}
    }, [leads]);
    useEffect(() => {
        try { localStorage.setItem('data:clientLeads', JSON.stringify(clientLeads)); } catch {}
    }, [clientLeads]);
    // Persist tasks for offline sync across pages
    useEffect(() => {
        try { localStorage.setItem('data:tasks', JSON.stringify(tasks)); } catch {}
    }, [tasks]);
    // Persist applications
    useEffect(() => {
        try { localStorage.setItem('data:applications', JSON.stringify(applications)); } catch {}
    }, [applications]);

    // ===== RBAC tenant-scoped permissions =====
    type PermissionKey = 'viewManageTeam' | 'financials' | 'deleteExport' | 'highLevelSettings' | 'editData' | 'viewData';
    type RoleKey = 'Admin' | 'Standard User' | 'Viewer';
    type RolePermissions = Record<RoleKey, Record<PermissionKey, boolean | 'view-only'>>;

    const defaultRolePermissions: RolePermissions = {
        'Admin': { viewManageTeam: true, financials: true, deleteExport: true, highLevelSettings: true, editData: true, viewData: true },
        'Standard User': { viewManageTeam: true, financials: false, deleteExport: false, highLevelSettings: false, editData: true, viewData: true },
        'Viewer': { viewManageTeam: 'view-only', financials: false, deleteExport: false, highLevelSettings: false, editData: false, viewData: true },
    };

    const getWorkspaceRolePermissions = useCallback((key: string): RolePermissions => {
        return rolePermsByWorkspace[key] || defaultRolePermissions;
    }, [rolePermsByWorkspace]);

    const setWorkspaceRolePermissions = useCallback((key: string, perms: RolePermissions) => {
        setRolePermsByWorkspace(curr => {
            const next = { ...curr, [key]: perms };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos, themePrefs, rolePermsByWorkspace: next, autoBackupEnabledByWorkspace, backupScheduleByWorkspace }));
            return next;
        });
    }, [theme, logos, themePrefs, rolePermsByWorkspace, backupScheduleByWorkspace]);

    // Current context helpers
    const getCurrentWorkspaceKey = useCallback((): string => {
        const up = userProfile as any;
        if (userProfile?.authRole === 'lawyer' && up?.firmName) return up.firmName as string;
        if (userProfile?.authRole === 'superadmin') return 'superadmin';
        return 'platform';
    }, [userProfile]);

    const getCurrentWorkspaceRolePermissions = useCallback((): RolePermissions => {
        const key = getCurrentWorkspaceKey();
        return getWorkspaceRolePermissions(key);
    }, [getCurrentWorkspaceKey, getWorkspaceRolePermissions]);

    const hasPermission = useCallback((perm: PermissionKey): boolean | 'view-only' => {
        // Superadmin full access
        if (userProfile?.authRole === 'superadmin') return true;
        const tm = (userProfile as any) || {};
        const role: RoleKey | undefined = tm.accessLevel as RoleKey | undefined;
        if (!role) return false;
        const perms = getCurrentWorkspaceRolePermissions();
        const val = perms[role]?.[perm];
        return (val === true || val === 'view-only') ? val : !!val;
    }, [userProfile, getCurrentWorkspaceRolePermissions]);

    const can = useCallback((perm: PermissionKey): boolean => {
        const v = hasPermission(perm);
        return v === true;
    }, [hasPermission]);

    // ===== Backup utilities =====
    const getWorkspaceBackup = useCallback((key?: string) => {
        const workspaceKey = key || getCurrentWorkspaceKey();
        const backup = {
            version: 1,
            timestamp: new Date().toISOString(),
            workspaceKey,
            settings: {
                theme: theme,
                themePref: themePrefs[workspaceKey] || null,
                logo: logos[workspaceKey] || null,
                rolePermissions: rolePermsByWorkspace[workspaceKey] || null,
            },
            data: {
                teamMembers,
                clients,
                tasks,
                appointments,
                invoicesData,
                notifications,
                leads,
                clientLeads,
            applications,
                invitations,
            },
        };
        return backup;
    }, [getCurrentWorkspaceKey, theme, themePrefs, logos, rolePermsByWorkspace, teamMembers, clients, tasks, appointments, invoicesData, notifications, leads, clientLeads, invitations]);

    const saveDailyBackup = useCallback((key?: string) => {
        const workspaceKey = key || getCurrentWorkspaceKey();
        const today = new Date().toISOString().slice(0,10);
        const storageKey = `backup:${workspaceKey}:${today}`;
        try {
            const existing = localStorage.getItem(storageKey);
            if (!existing) {
                const backup = getWorkspaceBackup(workspaceKey);
                localStorage.setItem(storageKey, JSON.stringify(backup));
            }
        } catch (e) {
            console.warn('Failed to persist daily backup', e);
        }
        // also record last backup date
        localStorage.setItem(`backup:last:${workspaceKey}`, today);
    }, [getWorkspaceBackup, getCurrentWorkspaceKey]);

    const isAutoBackupEnabled = useCallback((key?: string): boolean => {
        const workspaceKey = key || getCurrentWorkspaceKey();
        const val = autoBackupEnabledByWorkspace[workspaceKey];
        // Default to true (enabled) if not set
        return typeof val === 'boolean' ? val : true;
    }, [autoBackupEnabledByWorkspace, getCurrentWorkspaceKey]);

    const setAutoBackupEnabled = useCallback((key: string, enabled: boolean) => {
        setAutoBackupEnabledByWorkspace(curr => {
            const next = { ...curr, [key]: enabled };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos, themePrefs, rolePermsByWorkspace, autoBackupEnabledByWorkspace: next, backupScheduleByWorkspace }));
            return next;
        });
    }, [theme, logos, themePrefs, rolePermsByWorkspace, backupScheduleByWorkspace]);

    const getBackupSchedule = useCallback((key?: string): string => {
        const workspaceKey = key || getCurrentWorkspaceKey();
        // default 22:00 (10 PM)
        return backupScheduleByWorkspace[workspaceKey] || '22:00';
    }, [backupScheduleByWorkspace, getCurrentWorkspaceKey]);

    const setBackupSchedule = useCallback((key: string, time: string) => {
        setBackupScheduleByWorkspace(curr => {
            const next = { ...curr, [key]: time };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ theme, logos, themePrefs, rolePermsByWorkspace, autoBackupEnabledByWorkspace, backupScheduleByWorkspace: next }));
            return next;
        });
    }, [theme, logos, themePrefs, rolePermsByWorkspace, autoBackupEnabledByWorkspace]);

    // Schedule-based daily backup at configured local time
    useEffect(() => {
        if (!isLoaded) return;
        const key = getCurrentWorkspaceKey();
        if (!isAutoBackupEnabled(key)) return;
        const interval = setInterval(() => {
            const schedule = getBackupSchedule(key); // 'HH:mm'
            const now = new Date();
            const [hh, mm] = schedule.split(':').map(n => parseInt(n, 10));
            const scheduled = new Date();
            scheduled.setHours(hh, mm, 0, 0);
            const today = now.toISOString().slice(0,10);
            const last = localStorage.getItem(`backup:last:${key}`);
            if (last === today) return; // already backed up today
            if (now.getTime() >= scheduled.getTime()) {
                saveDailyBackup(key);
            }
        }, 60 * 1000); // check every minute
        return () => clearInterval(interval);
    }, [isLoaded, autoBackupEnabledByWorkspace, isAutoBackupEnabled, getCurrentWorkspaceKey, getBackupSchedule, saveDailyBackup]);

    const login = useCallback(async (email: string, pass: string): Promise<UserProfile | null> => {
        console.log('🔧 Login function called with:', { email, pass });
        
        // Simulate auth for static data
        const lowerCaseEmail = email.toLowerCase();
        console.log('🔍 Searching for email:', lowerCaseEmail);
        console.log('👥 Available clients:', clients.map(c => c.email));
        console.log('👨‍💼 Available team members:', teamMembers.map(t => t.email));
        
        // Prioritize finding the user by email first, regardless of array order
        const foundClient = clients.find(u => u.email.toLowerCase() === lowerCaseEmail);
        if (foundClient) {
            console.log('✅ Found client:', foundClient.name);
            if (foundClient.password === pass || pass === 'password123') {
                const profile = { ...foundClient, authRole: 'client' as const };
                console.log('🎉 Client login successful:', profile);
                setUserProfile(profile);
                try { localStorage.setItem('auth:userProfile', JSON.stringify(profile)); } catch {}
                setLoadingProfile(false);
                console.log('✅ Loading profile set to false for client');
                return profile;
            } else {
                console.log('❌ Client password mismatch');
                throw new Error("Invalid credentials.");
            }
        }

        const foundTeamMember = teamMembers.find(u => u.email.toLowerCase() === lowerCaseEmail);
        if (foundTeamMember) {
            console.log('✅ Found team member:', foundTeamMember.name);
            if (foundTeamMember.password === pass || pass === 'password123') {
                let authRole: 'admin' | 'lawyer' | 'superadmin';
                
                // Check for super admin by email
                if (foundTeamMember.email === 'admin@heru.com') {
                    authRole = 'superadmin';
                } else if (foundTeamMember.type === 'admin') {
                    authRole = 'admin';
                } else {
                    authRole = 'lawyer';
                }
                
                const profile = { ...foundTeamMember, authRole };
                console.log('🎉 Team member login successful:', profile);
                setUserProfile(profile);
                try { localStorage.setItem('auth:userProfile', JSON.stringify(profile)); } catch {}
                setLoadingProfile(false);
                console.log('✅ Loading profile set to false for team member');
                return profile;
            } else {
                console.log('❌ Team member password mismatch');
                 throw new Error("Invalid credentials.");
            }
        }

        console.log('❌ No user found with email:', lowerCaseEmail);
        throw new Error("Invalid credentials.");
    }, [clients, teamMembers]);

    const logout = useCallback(async () => {
        setUserProfile(null);
        try { localStorage.removeItem('auth:userProfile'); } catch {}
    }, []);

    const sendPasswordReset = useCallback(async (email: string) => {
        console.warn("Firebase not configured. Password reset is disabled.");
        // Simulate success in offline mode for UI testing
        return Promise.resolve();
    }, []);

    const register = useCallback(async (details: Omit<Partial<UserProfile>, 'authRole'> & { role: 'client' | 'lawyer', password?: string, fullName?: string, email?: string, termsAgreed: boolean, marketingConsent?: boolean }, connectedLawyerId: number | null = null): Promise<UserProfile | null> => {
        console.log('🔍 Register function called with details:', details);
        const { email, password, role, fullName, termsAgreed, marketingConsent } = details;
        if (!email || !password || !role || !fullName) {
            console.error('❌ Missing details for registration:', { email, password, role, fullName });
            throw new Error("Missing details for registration.");
        }
        
        let newProfile: UserProfile;

        const commonData = {
            id: Date.now(),
            name: fullName,
            email: email,
            password: password,
            termsAgreed: termsAgreed,
            marketingConsent: !!marketingConsent,
        };

        if (role === 'client') {
            newProfile = {
                ...commonData,
                authRole: 'client',
                phone: '', caseType: 'Unassigned', status: 'Active', portalStatus: 'Active', lastContact: new Date().toISOString().split('T')[0],
                avatar: `https://i.pravatar.cc/150?u=${email}`, countryOfOrigin: 'Unknown', currentLocation: 'Unknown',
                joined: new Date().toISOString().split('T')[0], age: 0, educationLevel: 'Unknown',
                coins: 25, // Welcome bonus
                onboardingComplete: false, // <-- New flag
                connectedLawyerId: connectedLawyerId,
                connectionRequestFromLawyerId: null,
                caseSummary: { priority: 'Medium', caseType: 'Unassigned', currentStatus: 'New', nextStep: 'Onboarding', dueDate: '' },
                activity: [], documents: [], tasks: [], agreements: [],
                intakeForm: { status: 'not_started' },
            };
            setClients(prev => [...prev, newProfile as Client]);
        } else { // Lawyer
            newProfile = {
                id: commonData.id,
                name: commonData.name,
                email: commonData.email,
                password: commonData.password,
                authRole: 'lawyer',
                role: 'Awaiting Onboarding',
                avatar: `https://i.pravatar.cc/150?u=${email}`,
                type: 'legal', phone: '', accessLevel: 'Admin', status: 'awaiting_approval', plan: 'Pro Team',
                location: 'Unknown', yearsOfPractice: 0, successRate: 0, licenseNumber: '', registrationNumber: '',
                firmName: (details as any).firmName || 'Unknown Firm',
                firmAction: (details as any).firmAction || 'register',
                serviceLanguages: (details as any).serviceLanguages || [],
                stats: [], specialties: ['Awaiting Activation'],
                languages: (details as any).serviceLanguages || [],
                consultationType: 'Paid',
                idCardUrl: (details as any).idCardUrl || undefined
            } as TeamMember & { authRole: 'lawyer' };
            setTeamMembers(prev => [...prev, newProfile as TeamMember]);
        }
        
        // Simulate login after registration
        console.log('📝 Setting user profile:', newProfile);
        setUserProfile(newProfile);
        
        return newProfile;
    }, []);

    const updateUserProfile = useCallback(async (updates: Partial<UserProfile>) => {
        setUserProfile(currentProfile => {
            if (!currentProfile) return null;
            const updatedProfile = { ...currentProfile, ...updates } as UserProfile;
            
            try { localStorage.setItem('auth:userProfile', JSON.stringify(updatedProfile)); } catch {}
            return updatedProfile;
        });
    }, []);

    const addLead = useCallback((lead: Lead) => {
        setLeads(prev => [lead, ...prev]);
    }, []);

    const updateLead = useCallback((updatedLead: Lead) => {
        setLeads(prev => prev.map(l => l.id === updatedLead.id ? updatedLead : l));
        // Keep task-linked display names/avatars in sync when a Lead is renamed
        setTasks(prev => prev.map(t => {
            if (t?.client?.id === updatedLead.id) {
                const nextClient = {
                    ...t.client,
                    name: (updatedLead as any).name || t.client.name,
                    avatar: ((updatedLead as any).avatar ?? t.client.avatar) as string,
                };
                return { ...t, client: nextClient };
            }
            return t;
        }));
    }, []);

    const addClientLead = useCallback((lead: ClientLead) => {
        setClientLeads(prev => [lead, ...prev]);
    }, []);

    const updateClientLead = useCallback((updatedLead: ClientLead) => {
        setClientLeads(prev => prev.map(l => l.id === updatedLead.id ? updatedLead : l));
        // Also propagate to any tasks that reference this lead as their client field
        setTasks(prev => prev.map(t => {
            if (t?.client?.id === updatedLead.id) {
                const nextClient = {
                    ...t.client,
                    name: updatedLead.name || t.client.name,
                    avatar: ((updatedLead as any).avatar ?? t.client.avatar) as string,
                };
                return { ...t, client: nextClient };
            }
            return t;
        }));
    }, []);

    const addTeamMember = useCallback((member: TeamMember) => {
        setTeamMembers(prev => [...prev, member]);
                    // Firebase is disabled - no team member updates
    }, []);

    const addClient = useCallback((client: Client) => {
        setClients(prev => [...prev, client]);
    }, []);

    const updateClient = useCallback((updatedClient: Client) => {
        setClients(prev => prev.map(c => c.id === updatedClient.id ? updatedClient : c));
        // Keep task-linked display names/avatars in sync when a Client is renamed
        setTasks(prev => prev.map(t => {
            if (t?.client?.id === updatedClient.id) {
                const nextClient = {
                    ...t.client,
                    name: updatedClient.name || t.client.name,
                    avatar: (updatedClient.avatar ?? t.client.avatar) as string,
                };
                return { ...t, client: nextClient };
            }
            return t;
        }));
        setUserProfile(currentProfile => {
            if (currentProfile && currentProfile.id === updatedClient.id) {
                // Only merge if currentProfile is a Client or TeamMember
                let merged = { ...currentProfile, ...updatedClient };
                // Ensure status is only set to allowed values for both Client and TeamMember
                const allowedStatus = ['Active', 'Blocked', 'On-hold', 'Closed'];
                if (
                    (currentProfile as any).status !== undefined &&
                    !allowedStatus.includes(updatedClient.status as string)
                ) {
                    merged.status = 'Active'; // fallback to a safe default
                }
                // Remove superadmin from authRole if present
                if (merged.authRole === 'superadmin') {
                    merged.authRole = currentProfile.authRole;
                }
                return merged as UserProfile;
            }
            return currentProfile;
        });
    }, []);
    
    const updateTeamMember = useCallback((updatedMember: TeamMember) => {
        setTeamMembers(prev => prev.map(m => m.id === updatedMember.id ? updatedMember : m));
        if (userProfile && userProfile.id === updatedMember.id) {
             updateUserProfile(updatedMember as UserProfile);
        }
    }, [userProfile, updateUserProfile]);

    const addTask = useCallback((task: Task) => {
        try { console.log('[GlobalData] addTask called:', task); } catch {}
        setTasks(prev => {
            try { console.log('[GlobalData] addTask prev length:', prev.length); } catch {}
            const next = [task, ...prev];
            try { console.log('[GlobalData] addTask next length:', next.length); } catch {}
            return next;
        });
    }, []);

    const updateTask = useCallback((id: number, updates: Partial<Task>) => {
        try { console.log('[GlobalData] updateTask called:', { id, updates }); } catch {}
        setTasks(prev => {
            const before = prev.find(t => t.id === id);
            const next = prev.map(t => t.id === id ? { ...t, ...updates } : t);
            const after = next.find(t => t.id === id);
            try { console.log('[GlobalData] updateTask before->after:', { before, after }); } catch {}
            return next;
        });
    }, []);

    const addAppointment = useCallback((appointment: Appointment) => {
        setAppointments(prev => [appointment, ...prev]);
        // Emit notification for appointment creation
        const note: Notification = {
            id: Date.now(),
            date: new Date().toISOString(),
            title: 'Appointment Scheduled',
            message: `${appointment.name} • ${new Date(appointment.dateTime).toLocaleString()} (${appointment.type})`,
            target: 'Lawyers',
            isRead: false,
        };
        setNotifications(prev => [note, ...prev]);
        // Simulate external calendar syncs if connected
        if (calendarIntegrations.googleConnected) {
            const g: Notification = {
                id: Date.now() + 1,
                date: new Date().toISOString(),
                title: 'Google Calendar Synced',
                message: `Event created for ${appointment.name}`,
                target: 'Lawyers',
                isRead: false,
            };
            setNotifications(prev => [g, ...prev]);
        }
        if (calendarIntegrations.outlookConnected) {
            const o: Notification = {
                id: Date.now() + 2,
                date: new Date().toISOString(),
                title: 'Outlook Calendar Synced',
                message: `Event created for ${appointment.name}`,
                target: 'Lawyers',
                isRead: false,
            };
            setNotifications(prev => [o, ...prev]);
        }
    }, [calendarIntegrations]);

    const updateAppointment = useCallback((id: number, updates: Partial<Appointment>) => {
        setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
        const note: Notification = {
            id: Date.now(),
            date: new Date().toISOString(),
            title: 'Appointment Updated',
            message: `Appointment #${id} has been updated`,
            target: 'Lawyers',
            isRead: false,
        };
        setNotifications(prev => [note, ...prev]);
    }, []);

    const deleteAppointment = useCallback((id: number) => {
        setAppointments(prev => prev.filter(a => a.id !== id));
        const note: Notification = {
            id: Date.now(),
            date: new Date().toISOString(),
            title: 'Appointment Canceled',
            message: `Appointment #${id} has been canceled`,
            target: 'Lawyers',
            isRead: false,
        };
        setNotifications(prev => [note, ...prev]);
    }, []);

    const addNotification = useCallback((notification: Notification) => {
        setNotifications(prev => [notification, ...prev]);
    }, []);

    const updateNotification = useCallback((id: number, updates: Partial<Notification>) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n));
    }, []);

    const setCalendarIntegration = useCallback((provider: 'google' | 'outlook', connected: boolean) => {
        setCalendarIntegrations(curr => {
            const next = { ...curr, [provider === 'google' ? 'googleConnected' : 'outlookConnected']: connected };
            try {
                const storedPrefs = localStorage.getItem(LOCAL_STORAGE_KEY);
                const parsed = storedPrefs ? JSON.parse(storedPrefs) : {};
                parsed.calendarIntegrations = next;
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(parsed));
            } catch {}
            return next;
        });
    }, []);

    const convertLeadToFirm = useCallback((leadId: number) => {
        const lead = leads.find(l => l.id === leadId);
        if (!lead) return;

        const newFirm: TeamMember = {
            id: Date.now(),
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            password: 'password123',
            authRole: 'lawyer',
            role: 'Awaiting Verification',
            avatar: lead.avatar || `https://i.pravatar.cc/150?u=${lead.email}`,
            type: 'legal',
            accessLevel: 'Admin',
            languages: [],
            consultationType: 'Paid',
            status: 'Pending Activation',
            plan: 'Pro Team',
            location: 'Unknown',
            yearsOfPractice: 0,
            successRate: 0,
            licenseNumber: '',
            registrationNumber: '',
            firmName: lead.company,
            stats: [],
            specialties: []
        };

        setTeamMembers(prev => [...prev, newFirm]);
        setLeads(prev => prev.filter(l => l.id !== leadId));
    }, [leads]);
    
    const sendClientInvitation = useCallback((invitation: ClientInvitation) => {
        setInvitations(prev => [...prev, invitation]);
    }, []);
    
    const consumeClientInvitation = useCallback((email: string): ClientInvitation | null => {
        const invitation = invitations.find(inv => inv.email === email);
        if (invitation) {
            setInvitations(prev => prev.filter(inv => inv.email !== email));
            return invitation;
        }
        return null;
    }, [invitations]);

    const sendConnectionRequest = useCallback((clientId: number, request: ConnectionRequest) => {
        const client = clients.find(c => c.id === clientId);
        const lawyer = teamMembers.find(t => t.id === request.lawyerId);

        if (!client || !lawyer) {
            console.error("Client or Lawyer not found for connection request");
            return;
        }

        const newClientLead: ClientLead = {
            id: Date.now(),
            name: client.name,
            email: client.email,
            phone: client.phone,
            status: 'New',
            source: 'Platform Directory',
            owner: { name: lawyer.name, avatar: lawyer.avatar },
            lastContacted: new Date().toISOString(),
            createdDate: new Date().toISOString(),
            avatar: client.avatar,
            activity: [{
                id: Date.now(),
                type: 'Note',
                notes: `Connection request from client. Message: "${request.message}". Proposed meeting: ${request.proposedDate} at ${request.proposedTime}.`,
                date: new Date().toISOString(),
            }]
        };
        setClientLeads(prev => [newClientLead, ...prev]);
        
    }, [clients, teamMembers]);

    return (
        <GlobalDataContext.Provider value={{
            userProfile,
            loading,
            login,
            logout,
            register,
            sendPasswordReset,
            updateUserProfile,
            teamMembers,
            clients,
            tasks,
            appointments,
            invoicesData,
            notifications,
            leads,
            clientLeads,
            applications,
            addClientLead,
            updateClientLead,
            addLead,
            updateLead,
            convertLeadToFirm,
            updateTeamMember,
            addTeamMember,
            addClient,
            updateClient,
            addTask,
            updateTask,
            addApplication,
            updateApplication,
            addAppointment,
            updateAppointment,
            deleteAppointment,
            addNotification,
            updateNotification,
            calendarIntegrations,
            setCalendarIntegration,
            logos,
            setWorkspaceLogo,
            isLoaded,
            theme,
            setTheme,
            getWorkspaceThemeId,
            setWorkspaceThemeId,
            getWorkspaceThemeMode,
            setWorkspaceThemeMode,
            getWorkspaceRolePermissions,
            setWorkspaceRolePermissions,
            getCurrentWorkspaceKey,
            getCurrentWorkspaceRolePermissions,
            hasPermission,
            can,
            sendClientInvitation,
            consumeClientInvitation,
            sendConnectionRequest,
            getWorkspaceBackup,
            saveDailyBackup,
            isAutoBackupEnabled,
            setAutoBackupEnabled,
            getBackupSchedule,
            setBackupSchedule,
        }}>
            {/* AuthStateListener is removed as Firebase is disabled */}
            {children}
        </GlobalDataContext.Provider>
    );
}

export function useGlobalData() {
    const context = useContext(GlobalDataContext);
    if (context === undefined) {
        throw new Error('useGlobalData must be used within a GlobalDataProvider');
    }
    return context;
}
