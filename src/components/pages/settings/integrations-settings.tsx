
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { QuickBooksIcon } from "@/components/icons/QuickBooksIcon";
import { useToast } from "@/hooks/use-toast";
import { GmailIcon } from "@/components/icons/GmailIcon";
import { OutlookIcon } from "@/components/icons/OutlookIcon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { useGlobalData } from "@/context/GlobalDataContext";

export function IntegrationsSettings() {
    const { toast } = useToast();
    const { getCurrentWorkspaceKey, calendarIntegrations, setCalendarIntegration } = useGlobalData();
    const wsKey = getCurrentWorkspaceKey();
    const storageKey = `integrations:whatsapp:${wsKey}`;
    const [waConfig, setWaConfig] = useState({
        businessAccountId: "",
        appId: "",
        appSecret: "",
        accessToken: "",
        verifyToken: "",
        businessPhone: "",
        enabled: true,
    });

    useEffect(() => {
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                setWaConfig((prev) => ({ ...prev, ...parsed }));
            }
        } catch {}
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storageKey]);

    const saveWa = () => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(waConfig));
            toast({ title: "Saved", description: "WhatsApp Business settings updated for this workspace." });
        } catch (e) {
            toast({ title: "Failed to save", description: "Please try again.", variant: "destructive" });
        }
    };
    return (
        <Card>
            <CardHeader>
                <CardTitle>Integrations</CardTitle>
                <CardDescription>Connect your firm's tools to streamline your workflow.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* WhatsApp Business (Meta Cloud API) */}
                <Card>
                    <CardHeader>
                        <CardTitle>WhatsApp Business</CardTitle>
                        <CardDescription>
                            Connect Meta WhatsApp Business Cloud API to enable in-CRM chat. Save your credentials per workspace.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        <div className="grid md:grid-cols-2 gap-4">
                            <div>
                                <Label htmlFor="wa-business-account">Business Account ID</Label>
                                <Input id="wa-business-account" value={waConfig.businessAccountId}
                                    onChange={(e) => setWaConfig({ ...waConfig, businessAccountId: e.target.value })}
                                    placeholder="e.g., 123456789012345" />
                            </div>
                            <div>
                                <Label htmlFor="wa-app-id">App ID</Label>
                                <Input id="wa-app-id" value={waConfig.appId}
                                    onChange={(e) => setWaConfig({ ...waConfig, appId: e.target.value })}
                                    placeholder="Meta App ID" />
                            </div>
                            <div>
                                <Label htmlFor="wa-app-secret">App Secret</Label>
                                <Input id="wa-app-secret" type="password" value={waConfig.appSecret}
                                    onChange={(e) => setWaConfig({ ...waConfig, appSecret: e.target.value })}
                                    placeholder="Meta App Secret" />
                            </div>
                            <div>
                                <Label htmlFor="wa-access-token">Access Token</Label>
                                <Input id="wa-access-token" type="password" value={waConfig.accessToken}
                                    onChange={(e) => setWaConfig({ ...waConfig, accessToken: e.target.value })}
                                    placeholder="Permanent Access Token" />
                            </div>
                            <div>
                                <Label htmlFor="wa-verify-token">Webhook Verify Token</Label>
                                <Input id="wa-verify-token" value={waConfig.verifyToken}
                                    onChange={(e) => setWaConfig({ ...waConfig, verifyToken: e.target.value })}
                                    placeholder="Your chosen verify token" />
                            </div>
                            <div>
                                <Label htmlFor="wa-business-phone">Business Phone (E.164)</Label>
                                <Input id="wa-business-phone" value={waConfig.businessPhone}
                                    onChange={(e) => setWaConfig({ ...waConfig, businessPhone: e.target.value })}
                                    placeholder="e.g., +14155552671" />
                            </div>
                        </div>
                        <div className="text-xs text-muted-foreground">
                            Webhook URL (for inbound messages): set to your function endpoint, e.g. <code>/api/whatsapp/webhook</code>. We can add this endpoint next.
                        </div>
                    </CardContent>
                    <CardFooter className="flex items-center gap-2">
                        <Button onClick={saveWa}>Save WhatsApp Settings</Button>
                        <Button variant="outline" onClick={() => window.open('https://developers.facebook.com/docs/whatsapp/cloud-api', '_blank', 'noopener,noreferrer')}>Cloud API Docs</Button>
                    </CardFooter>
                </Card>
                {/* Google Calendar */}
                <Card>
                    <CardHeader className="flex flex-row items-center gap-4">
                        <div className="h-10 w-10 rounded bg-red-500/10 text-red-500 grid place-items-center font-bold">
                            G
                        </div>
                        <div>
                            <CardTitle>Google Calendar</CardTitle>
                            <CardDescription>Sync your appointments to Google Calendar.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                        {calendarIntegrations.googleConnected ? (
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    setCalendarIntegration('google', false);
                                    toast({ title: 'Disconnected', description: 'Google Calendar disconnected.' });
                                }}
                            >
                                Disconnect Google Calendar
                            </Button>
                        ) : (
                            <Button
                                onClick={() => {
                                    setCalendarIntegration('google', true);
                                    toast({ title: 'Connected', description: 'Google Calendar connected. New appointments will sync.' });
                                }}
                            >
                                Connect Google Calendar
                            </Button>
                        )}
                    </CardFooter>
                </Card>

                {/* Outlook Calendar */}
                <Card>
                    <CardHeader className="flex flex-row items-center gap-4">
                        <QuickBooksIcon className="h-10 w-10" />
                        <div>
                            <CardTitle>QuickBooks</CardTitle>
                            <CardDescription>Sync your invoices and payments automatically with QuickBooks Online.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                         <Button onClick={() => toast({ title: "Connecting...", description: "Redirecting to QuickBooks for authorization." })}>
                            <QuickBooksIcon className="mr-2 h-5 w-5" />
                            Connect to QuickBooks
                        </Button>
                    </CardFooter>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center gap-4">
                        <GmailIcon className="h-10 w-10" />
                        <div>
                            <CardTitle>Gmail</CardTitle>
                            <CardDescription>Sync your emails and contacts to manage client communication seamlessly.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                         <Button onClick={() => toast({ title: "Connecting...", description: "Redirecting to Google for authorization." })}>
                            <GmailIcon className="mr-2 h-5 w-5" />
                            Connect to Gmail
                        </Button>
                    </CardFooter>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center gap-4">
                        <OutlookIcon className="h-10 w-10" />
                        <div>
                            <CardTitle>Outlook Calendar</CardTitle>
                            <CardDescription>Integrate your Outlook calendar for unified scheduling.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                        {calendarIntegrations.outlookConnected ? (
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    setCalendarIntegration('outlook', false);
                                    toast({ title: 'Disconnected', description: 'Outlook Calendar disconnected.' });
                                }}
                            >
                                Disconnect Outlook Calendar
                            </Button>
                        ) : (
                            <Button
                                onClick={() => {
                                    setCalendarIntegration('outlook', true);
                                    toast({ title: 'Connected', description: 'Outlook Calendar connected. New appointments will sync.' });
                                }}
                            >
                                <OutlookIcon className="mr-2 h-5 w-5" />
                                Connect Outlook Calendar
                            </Button>
                        )}
                    </CardFooter>
                </Card>
            </CardContent>
        </Card>
    );
}
