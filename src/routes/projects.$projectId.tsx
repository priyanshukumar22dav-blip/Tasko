import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell, RequireAuth } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowLeft, Plus, Trash2, UserPlus, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/projects/$projectId")({
  component: () => (<RequireAuth><AppShell><ProjectDetail /></AppShell></RequireAuth>),
  head: () => ({ meta: [{ title: "Project — Tessera" }] }),
});

type Profile = { id: string; email: string; full_name: string | null };
type Project = { id: string; name: string; description: string | null; owner_id: string };
type Member = { id: string; user_id: string; added_at: string };
type Task = {
  id: string; project_id: string; title: string; description: string | null;
  status: "todo" | "in_progress" | "done"; priority: "low" | "medium" | "high";
  assignee_id: string | null; created_by: string; due_date: string | null;
};

function ProjectDetail() {
  const { projectId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);

  const isOwner = !!user && !!project && project.owner_id === user.id;

  const loadAll = useCallback(async () => {
    const [{ data: pr }, { data: ms }, { data: ts }] = await Promise.all([
      supabase.from("projects").select("*").eq("id", projectId).maybeSingle(),
      supabase.from("project_members").select("*").eq("project_id", projectId),
      supabase.from("tasks").select("*").eq("project_id", projectId).order("created_at", { ascending: false }),
    ]);
    if (!pr) {
      toast.error("Project not found or access denied");
      navigate({ to: "/projects" });
      return;
    }
    setProject(pr as Project);
    setMembers((ms ?? []) as Member[]);
    setTasks((ts ?? []) as Task[]);

    const ids = new Set<string>();
    ids.add((pr as Project).owner_id);
    (ms ?? []).forEach((m) => ids.add((m as Member).user_id));
    (ts ?? []).forEach((t) => { if ((t as Task).assignee_id) ids.add((t as Task).assignee_id!); });
    if (ids.size) {
      const { data: profs } = await supabase.from("profiles").select("id, email, full_name").in("id", Array.from(ids));
      const map: Record<string, Profile> = {};
      (profs ?? []).forEach((p) => { map[(p as Profile).id] = p as Profile; });
      setProfiles(map);
    }
    setLoading(false);
  }, [projectId, navigate]);

  useEffect(() => { loadAll(); }, [loadAll]);

  if (loading || !project) return <div className="text-muted-foreground">Loading…</div>;

  const memberUserIds = [project.owner_id, ...members.map((m) => m.user_id)];
  const assignableProfiles = memberUserIds.map((id) => profiles[id]).filter(Boolean) as Profile[];

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-3 text-muted-foreground">
          <Link to="/projects"><ArrowLeft className="mr-1 h-4 w-4" /> All projects</Link>
        </Button>
        <div className="mt-2 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{project.name}</h1>
            {project.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{project.description}</p>}
          </div>
          <Badge variant="outline" className="font-normal">
            {isOwner ? <><ShieldCheck className="mr-1 h-3 w-3" />Manager</> : <><User className="mr-1 h-3 w-3" />Member</>}
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
          <TabsTrigger value="team">Team ({memberUserIds.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-6">
          <TasksPanel
            tasks={tasks}
            profiles={profiles}
            assignableProfiles={assignableProfiles}
            isOwner={isOwner}
            currentUserId={user!.id}
            projectId={project.id}
            onChanged={loadAll}
          />
        </TabsContent>

        <TabsContent value="team" className="mt-6">
          <TeamPanel
            project={project}
            members={members}
            profiles={profiles}
            isOwner={isOwner}
            onChanged={loadAll}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------- Tasks ---------- */

function TasksPanel({
  tasks, profiles, assignableProfiles, isOwner, currentUserId, projectId, onChanged,
}: {
  tasks: Task[]; profiles: Record<string, Profile>; assignableProfiles: Profile[];
  isOwner: boolean; currentUserId: string; projectId: string; onChanged: () => Promise<void>;
}) {
  const grouped = useMemo(() => ({
    todo: tasks.filter((t) => t.status === "todo"),
    in_progress: tasks.filter((t) => t.status === "in_progress"),
    done: tasks.filter((t) => t.status === "done"),
  }), [tasks]);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {isOwner && <NewTaskDialog projectId={projectId} assignableProfiles={assignableProfiles} currentUserId={currentUserId} onCreated={onChanged} />}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {(["todo", "in_progress", "done"] as const).map((col) => (
          <div key={col} className="rounded-xl border border-border bg-card/40 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-medium">
                {col === "todo" ? "To do" : col === "in_progress" ? "In progress" : "Done"}
              </h3>
              <span className="text-xs text-muted-foreground">{grouped[col].length}</span>
            </div>
            <div className="space-y-2">
              {grouped[col].length === 0 && (
                <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No tasks
                </div>
              )}
              {grouped[col].map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  assignee={t.assignee_id ? profiles[t.assignee_id] : undefined}
                  isOwner={isOwner}
                  canEditStatus={isOwner || t.assignee_id === currentUserId}
                  onChanged={onChanged}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskCard({ task, assignee, isOwner, canEditStatus, onChanged }: {
  task: Task; assignee?: Profile; isOwner: boolean; canEditStatus: boolean; onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const overdue = task.status !== "done" && task.due_date && new Date(task.due_date) < new Date();

  const updateStatus = async (status: Task["status"]) => {
    setBusy(true);
    const { error } = await supabase.from("tasks").update({ status }).eq("id", task.id);
    if (error) toast.error(error.message); else { toast.success("Updated"); await onChanged(); }
    setBusy(false);
  };

  const remove = async () => {
    if (!confirm("Delete this task?")) return;
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); await onChanged(); }
  };

  const priorityColor = {
    high: "var(--priority-high)", medium: "var(--priority-med)", low: "var(--priority-low)",
  }[task.priority];

  return (
    <div className="rounded-lg border border-border bg-background p-3" style={{ boxShadow: "var(--shadow-soft)" }}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-medium leading-snug">{task.title}</div>
        {isOwner && (
          <button onClick={remove} className="text-muted-foreground transition-colors hover:text-destructive" aria-label="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {task.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5" style={{ borderColor: priorityColor, color: priorityColor }}>
          {task.priority}
        </span>
        {task.due_date && (
          <span className={`rounded-full bg-secondary px-2 py-0.5 ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
            {overdue ? "Overdue · " : "Due "}{new Date(task.due_date).toLocaleDateString()}
          </span>
        )}
        {assignee && (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
            {assignee.full_name ?? assignee.email}
          </span>
        )}
      </div>
      {canEditStatus && (
        <div className="mt-3">
          <Select value={task.status} onValueChange={(v) => updateStatus(v as Task["status"])} disabled={busy}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todo">To do</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

function NewTaskDialog({ projectId, assignableProfiles, currentUserId, onCreated }: {
  projectId: string; assignableProfiles: Profile[]; currentUserId: string; onCreated: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [assignee, setAssignee] = useState<string>("unassigned");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const t = z.string().trim().min(1, "Title required").max(140).parse(title);
      const d = description.trim().slice(0, 1000) || null;
      const { error } = await supabase.from("tasks").insert({
        project_id: projectId,
        title: t,
        description: d,
        priority,
        assignee_id: assignee === "unassigned" ? null : assignee,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        created_by: currentUserId,
      });
      if (error) throw error;
      toast.success("Task created");
      setTitle(""); setDescription(""); setPriority("medium"); setAssignee("unassigned"); setDueDate("");
      setOpen(false);
      await onCreated();
    } catch (err) {
      toast.error(err instanceof z.ZodError ? err.issues[0].message : err instanceof Error ? err.message : "Could not create task");
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus className="mr-1.5 h-4 w-4" /> New task</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create a task</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2"><Label htmlFor="ttitle">Title</Label><Input id="ttitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Write the launch announcement" /></div>
          <div className="space-y-2"><Label htmlFor="tdesc">Description</Label><Textarea id="tdesc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tdue">Due date</Label>
              <Input id="tdue" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Assignee</Label>
            <Select value={assignee} onValueChange={setAssignee}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {assignableProfiles.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !title.trim()}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Team ---------- */

function TeamPanel({ project, members, profiles, isOwner, onChanged }: {
  project: Project; members: Member[]; profiles: Record<string, Profile>; isOwner: boolean; onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const addByEmail = async () => {
    setBusy(true);
    try {
      const e = z.string().trim().email("Enter a valid email").parse(email);
      // Look up user by email via profiles table
      const { data: prof, error: profErr } = await supabase.from("profiles").select("id").ilike("email", e).maybeSingle();
      if (profErr) throw profErr;
      if (!prof) {
        toast.error("No user with that email. Ask them to sign up first.");
        return;
      }
      if ((prof as { id: string }).id === project.owner_id) {
        toast.info("That's already the project owner");
        return;
      }
      const { error } = await supabase.from("project_members").insert({ project_id: project.id, user_id: (prof as { id: string }).id });
      if (error) {
        if (error.code === "23505") toast.info("Already a member");
        else throw error;
      } else {
        toast.success("Member added");
      }
      setEmail(""); setOpen(false);
      await onChanged();
    } catch (err) {
      toast.error(err instanceof z.ZodError ? err.issues[0].message : err instanceof Error ? err.message : "Could not add member");
    } finally { setBusy(false); }
  };

  const remove = async (memberId: string) => {
    if (!confirm("Remove this member from the project?")) return;
    const { error } = await supabase.from("project_members").delete().eq("id", memberId);
    if (error) toast.error(error.message); else { toast.success("Removed"); await onChanged(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {isOwner && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button variant="outline"><UserPlus className="mr-1.5 h-4 w-4" /> Add teammate</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add a teammate</DialogTitle></DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="memail">Their email</Label>
                <Input id="memail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@team.com" />
                <p className="text-xs text-muted-foreground">They must already have a Tessera account.</p>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={addByEmail} disabled={busy || !email.trim()}>Add</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <MemberRow profile={profiles[project.owner_id]} role="Manager" />
        {members.map((m) => (
          <MemberRow
            key={m.id}
            profile={profiles[m.user_id]}
            role="Member"
            onRemove={isOwner ? () => remove(m.id) : undefined}
          />
        ))}
        {members.length === 0 && !isOwner && (
          <div className="px-4 py-3 text-sm text-muted-foreground">Just the manager so far.</div>
        )}
      </div>
    </div>
  );
}

function MemberRow({ profile, role, onRemove }: { profile?: Profile; role: string; onRemove?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs">
          {(profile?.full_name ?? profile?.email ?? "?").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{profile?.full_name ?? profile?.email ?? "Unknown"}</div>
          {profile?.email && profile.full_name && <div className="truncate text-xs text-muted-foreground">{profile.email}</div>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="font-normal">{role}</Badge>
        {onRemove && (
          <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove">
            <Trash2 className="h-4 w-4 text-muted-foreground" />
          </Button>
        )}
      </div>
    </div>
  );
}
