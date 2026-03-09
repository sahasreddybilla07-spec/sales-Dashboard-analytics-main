import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  Database,
  Brain,
  FileBarChart,
  Bot,
  Settings,
  FileSpreadsheet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface DatasetHit {
  id: string;
  name: string;
  row_count: number;
  column_count: number;
}

const pages = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/" },
  { name: "Data Center", icon: Database, path: "/data" },
  { name: "AI Insights", icon: Brain, path: "/insights" },
  { name: "Reports", icon: FileBarChart, path: "/reports" },
  { name: "AI Assistant", icon: Bot, path: "/assistant" },
  { name: "Settings", icon: Settings, path: "/settings" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [datasets, setDatasets] = useState<DatasetHit[]>([]);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Fetch datasets when palette opens
  useEffect(() => {
    if (!open || !user) return;
    supabase
      .from("datasets")
      .select("id, name, row_count, column_count")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => setDatasets(data || []));
  }, [open, user]);

  const go = useCallback(
    (path: string) => {
      setOpen(false);
      navigate(path);
    },
    [navigate],
  );

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search pages, datasets…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Pages">
          {pages.map((p) => (
            <CommandItem key={p.path} onSelect={() => go(p.path)}>
              <p.icon className="mr-2 h-4 w-4 text-muted-foreground" />
              {p.name}
            </CommandItem>
          ))}
        </CommandGroup>

        {datasets.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Datasets">
              {datasets.map((ds) => (
                <CommandItem key={ds.id} onSelect={() => go("/data")}>
                  <FileSpreadsheet className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span className="flex-1">{ds.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {ds.row_count.toLocaleString()} rows
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
