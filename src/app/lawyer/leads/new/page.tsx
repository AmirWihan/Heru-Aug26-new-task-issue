"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useGlobalData } from "@/context/GlobalDataContext";
import { type ClientLead } from "@/lib/data";

export default function NewLeadPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { userProfile, addClientLead } = useGlobalData();

  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!givenName.trim() || !familyName.trim() || !email.trim()) {
      toast({
        title: "Missing fields",
        description: "Given name, family name, and email are required.",
        variant: "destructive",
      });
      return;
    }

    const name = `${givenName.trim()} ${familyName.trim()}`;
    const owner = userProfile
      ? { name: userProfile.name, avatar: (userProfile as any).avatar || "" }
      : { name: "Owner", avatar: "" };

    const nowIso = new Date().toISOString();

    const newLead: ClientLead = {
      id: Date.now(),
      name,
      company: "",
      email: email.trim(),
      phone: phone.trim(),
      status: "New",
      source: "Manual Entry" as any,
      owner,
      lastContacted: nowIso,
      createdDate: nowIso,
      avatar: `https://i.pravatar.cc/150?u=${email.trim()}`,
      activity: [],
    } as any;

    addClientLead(newLead);
    toast({ title: "Lead added", description: `${name} has been created.` });
    router.push("/lawyer/leads");
  };

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>New Lead</CardTitle>
          <CardDescription>
            Enter the lead's basic details. Company is not required. Use family name to improve records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="given-name">Given Name</Label>
                <Input id="given-name" value={givenName} onChange={(e) => setGivenName(e.target.value)} placeholder="e.g., Jane" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family-name">Family Name</Label>
                <Input id="family-name" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="e.g., Doe" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane.doe@example.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1-202-555-0134" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => router.push("/lawyer/leads")}>Cancel</Button>
              <Button type="submit">Create Lead</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
