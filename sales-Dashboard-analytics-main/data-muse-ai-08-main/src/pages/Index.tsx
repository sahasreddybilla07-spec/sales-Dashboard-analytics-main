import { AppLayout } from "@/components/AppLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/contexts/OrgContext";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { Database, Upload, Clock, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { OnboardingModal } from "@/components/OnboardingModal";
import { motion } from "framer-motion";

interface DatasetSummary {
  id: string;
  name: string;
  row_count: number;
  column_count: number;
  summary: any;
  columns: any;
  sample_data: any;
  created_at: string;
}

const Dashboard = () => {
  const { user } = useAuth();
  const { firstName, settings, refreshSettings, organization } = useUserProfile();
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (settings && !settings.onboarding_completed) {
      setShowOnboarding(true);
    }
  }, [settings]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("datasets")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setDatasets(data || []);
        setLoading(false);
      });
  }, [user]);

  // Quick stats
  const datasetsThisMonth = datasets.filter((d) => {
    const created = new Date(d.created_at);
    const now = new Date();
    return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
  }).length;

  const lastReport = datasets.length > 0
    ? (() => {
        const diff = Date.now() - new Date(datasets[0].created_at).getTime();
        const hrs = Math.floor(diff / 3600000);
        if (hrs < 1) return "just now";
        if (hrs < 24) return `${hrs} hours ago`;
        return `${Math.floor(hrs / 24)} days ago`;
      })()
    : null;

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-60" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (<Skeleton key={i} className="h-24 rounded-xl" />))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (datasets.length === 0) {
    return (
      <AppLayout>
        <OnboardingModal open={showOnboarding} onComplete={() => { setShowOnboarding(false); refreshSettings(); }} />
        <div className="flex h-full items-center justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-4 max-w-md"
          >
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10">
              <Database className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              Get started, {firstName}!
            </h1>
            <p className="text-sm text-muted-foreground">
              Upload your first dataset in the Data Center to unlock analytics, charts, and AI-powered insights.
            </p>
            <Link
              to="/data"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Go to Data Center
            </Link>
          </motion.div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <OnboardingModal open={showOnboarding} onComplete={() => { setShowOnboarding(false); refreshSettings(); }} />
      <div className="space-y-6">
        {/* Personalized greeting */}
        <div>
          <h1 className="text-xl font-bold text-foreground">
            Welcome back, {firstName}! 👋
          </h1>
          <p className="text-sm text-muted-foreground">
            {organization?.company_name
              ? `${organization.company_name} · Analytics Dashboard`
              : "Analytics from your uploaded datasets"}
          </p>
        </div>

        {/* Quick stats bar */}
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-lg bg-primary/5 border border-primary/10 px-3 py-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-medium text-foreground">
              You have analyzed <span className="font-bold text-primary">{datasetsThisMonth}</span> dataset{datasetsThisMonth !== 1 ? "s" : ""} this month
            </span>
          </div>
          {lastReport && (
            <div className="flex items-center gap-2 rounded-lg bg-secondary/50 border border-border px-3 py-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                Last report generated <span className="font-medium text-foreground">{lastReport}</span>
              </span>
            </div>
          )}
        </div>

        <KpiCards datasets={datasets} />
        <DashboardCharts datasets={datasets} />
      </div>
    </AppLayout>
  );
};

export default Dashboard;
