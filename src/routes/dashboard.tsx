import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell, RequireAuth } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, AlertTriangle, ListTodo } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  component: () => (<RequireAuth><AppShell><Dashboard /></AppShell></RequireAuth>),
  head: () => ({ meta: [{ title: "Dashboard — Tessera" }] }),
});

type Task = {
  id: string; title: string; status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high"; due_date: string | null;
  project_id: string; assignee_id: string | null;
  projects: { name: string } | null;
};

function Dashboard() {
  const { user, profile, isAdmin } = useAuth();
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [allVisibleTasks, setAllVisibleTasks] = useState<Task[]>([]);
  const [projectCount, setProjectCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: mine }, { data: all }, { count }] = await Promise.all([
        supabase.from("tasks").select("*, projects(name)").eq("assignee_id", user.id).order("due_date", { ascending: true, nullsFirst: false }),
        supabase.from("tasks").select("*, projects(name)").order("created_at", { ascending: false }).limit(50),
        supabase.from("projects").select("*", { count: "exact", head: true }),
      ]);
      setMyTasks((mine ?? []) as Task[]);
      setAllVisibleTasks((all ?? []) as Task[]);
      setProjectCount(count ?? 0);
    })();
  }, [user]);

  const now = Date.now();
  const overdue = myTasks.filter((t) => t.status !== "done" && t.due_date && new Date(t.due_date).getTime() < now);
  const inProgress = myTasks.filter((t) => t.status === "in_progress");
  const todo = myTasks.filter((t) => t.status === "todo");
  const done = myTasks.filter((t) => t.status === "done");

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-muted-foreground">Hi {profile?.full_name?.split(" ")[0] ?? "there"},</p>
        <h1 className="mt-1 text-3xl tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          {isAdmin ? "Your team's view" : "Your work today"}
        </h1>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={ListTodo} label="To do" value={todo.length} tone="muted" />
        <Stat icon={Clock} label="In progress" value={inProgress.length} tone="progress" />
        <Stat icon={AlertTriangle} label="Overdue" value={overdue.length} tone="danger" />
        <Stat icon={CheckCircle2} label="Completed" value={done.length} tone="done" />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">My tasks</h2>
          <span className="text-xs text-muted-foreground">{myTasks.length} total · {projectCount} project{projectCount === 1 ? "" : "s"}</span>
        </div>
        {myTasks.length === 0 ? (
          <EmptyState
            title="Nothing assigned yet"
            body={isAdmin ? "Create a project and assign yourself a task to see it here." : "Once a manager assigns you work, it shows up here."}
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {myTasks.slice(0, 10).map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <section>
          <h2 className="mb-4 text-lg font-medium">Across your team</h2>
          {allVisibleTasks.length === 0 ? (
            <EmptyState title="No tasks yet" body="Create tasks inside a project to track team progress here." />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {allVisibleTasks.slice(0, 8).map((t) => (
                <TaskRow key={t.id} task={t} showAssignee />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; tone: "muted" | "progress" | "danger" | "done" }) {
  const color = {
    muted: "var(--status-todo)",
    progress: "var(--status-progress)",
    danger: "var(--priority-high)",
    done: "var(--status-done)",
  }[tone];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
          {label}
          <Icon className="h-4 w-4" style={{ color }} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{value}</div>
      </CardContent>
    </Card>
  );
}

function TaskRow({ task, showAssignee }: { task: Task; showAssignee?: boolean }) {
  const overdue = task.status !== "done" && task.due_date && new Date(task.due_date) < new Date();
  return (
    <Link to="/projects/$projectId" params={{ projectId: task.project_id }} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-secondary/40">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{task.projects?.name}</span>
          {task.due_date && (
            <span className={overdue ? "text-destructive" : ""}>
              · Due {new Date(task.due_date).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
      <StatusBadge status={task.status} />
    </Link>
  );
}

function StatusBadge({ status }: { status: Task["status"] }) {
  const map = {
    todo: { label: "To do", color: "var(--status-todo)" },
    in_progress: { label: "In progress", color: "var(--status-progress)" },
    done: { label: "Done", color: "var(--status-done)" },
  };
  const s = map[status];
  return (
    <Badge variant="outline" className="font-normal" style={{ borderColor: s.color, color: s.color }}>
      {s.label}
    </Badge>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center">
      <h3 className="text-base font-medium">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
