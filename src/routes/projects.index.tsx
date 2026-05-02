import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell, RequireAuth } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, FolderKanban, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/projects/")({
  component: () => (<RequireAuth><AppShell><Projects /></AppShell></RequireAuth>),
  head: () => ({ meta: [{ title: "Projects — Tessera" }] }),
});

type Project = { id: string; name: string; description: string | null; owner_id: string; created_at: string };

function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    setProjects((data ?? []) as Project[]);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const n = z.string().trim().min(1, "Name required").max(80).parse(name);
      const d = desc.trim().slice(0, 500) || null;
      const { error } = await supabase.from("projects").insert({ name: n, description: d, owner_id: user.id });
      if (error) throw error;
      toast.success("Project created");
      setName(""); setDesc(""); setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof z.ZodError ? err.issues[0].message : err instanceof Error ? err.message : "Could not create project");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">Projects you own or are a member of.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-1.5 h-4 w-4" /> New project</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create a project</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pname">Name</Label>
                <Input id="pname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Q1 Launch" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pdesc">Description (optional)</Label>
                <Textarea id="pdesc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={create} disabled={busy || !name.trim()}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/40 p-12 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-muted-foreground" />
          <h3 className="mt-4 text-base font-medium">No projects yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Create your first project to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Link
              key={p.id}
              to="/projects/$projectId"
              params={{ projectId: p.id }}
              className="group rounded-xl border border-border bg-card p-5 transition-all hover:border-foreground/20"
              style={{ boxShadow: "var(--shadow-soft)" }}
            >
              <div className="flex items-start justify-between">
                <h3 className="text-lg font-medium">{p.name}</h3>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              {p.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>}
              <div className="mt-4 text-xs text-muted-foreground">
                {p.owner_id === user?.id ? "Manager" : "Member"} · {new Date(p.created_at).toLocaleDateString()}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
