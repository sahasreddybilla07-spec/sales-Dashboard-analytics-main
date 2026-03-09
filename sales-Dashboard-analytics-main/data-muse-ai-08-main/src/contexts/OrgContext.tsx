import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Profile {
  id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  job_title: string | null;
  organization_id: string | null;
}

interface Organization {
  id: string;
  company_name: string;
  brand_logo_url: string | null;
  primary_color: string;
  industry_type: string;
}

interface UserSettings {
  theme_preference: string;
  onboarding_completed: boolean;
}

interface OrgContextType {
  profile: Profile | null;
  organization: Organization | null;
  settings: UserSettings | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  refreshOrg: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  updateOrg: (updates: Partial<Organization>) => Promise<void>;
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;
  firstName: string;
}

const OrgContext = createContext<OrgContextType>({
  profile: null,
  organization: null,
  settings: null,
  loading: true,
  refreshProfile: async () => {},
  refreshOrg: async () => {},
  refreshSettings: async () => {},
  updateProfile: async () => {},
  updateOrg: async () => {},
  updateSettings: async () => {},
  firstName: "Guest",
});

export const useUserProfile = () => useContext(OrgContext);

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, first_name, last_name, avatar_url, job_title, organization_id")
      .eq("id", user.id)
      .single();
    if (data) setProfile(data as Profile);
  }, [user]);

  const refreshOrg = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("organizations")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (data) setOrganization(data as Organization);
  }, [user]);

  const refreshSettings = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("user_settings")
      .select("theme_preference, onboarding_completed")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) {
      setSettings(data as UserSettings);
    } else {
      // Create default settings
      await supabase.from("user_settings").insert({ user_id: user.id });
      setSettings({ theme_preference: "dark", onboarding_completed: false });
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setOrganization(null);
      setSettings(null);
      setLoading(false);
      return;
    }
    Promise.all([refreshProfile(), refreshOrg(), refreshSettings()]).then(() => setLoading(false));
  }, [user, refreshProfile, refreshOrg, refreshSettings]);

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;
    await supabase.from("profiles").update({ ...updates, updated_at: new Date().toISOString() } as any).eq("id", user.id);
    await refreshProfile();
  };

  const updateOrg = async (updates: Partial<Organization>) => {
    if (!user || !organization) return;
    await supabase.from("organizations").update({ ...updates, updated_at: new Date().toISOString() } as any).eq("id", organization.id);
    await refreshOrg();
  };

  const updateSettings = async (updates: Partial<UserSettings>) => {
    if (!user) return;
    await supabase.from("user_settings").update({ ...updates, updated_at: new Date().toISOString() } as any).eq("user_id", user.id);
    await refreshSettings();
  };

  const firstName = profile?.first_name || profile?.display_name?.split(" ")[0] || "Guest";

  // Apply theme
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    if (settings.theme_preference === "light") {
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
    }
  }, [settings?.theme_preference]);

  // Apply brand color as CSS variable
  useEffect(() => {
    if (!organization?.primary_color) return;
    const root = document.documentElement;
    root.style.setProperty("--primary", organization.primary_color);
    root.style.setProperty("--accent", organization.primary_color);
    root.style.setProperty("--ring", organization.primary_color);
    root.style.setProperty("--sidebar-primary", organization.primary_color);
    root.style.setProperty("--sidebar-ring", organization.primary_color);
    return () => {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--accent");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--sidebar-primary");
      root.style.removeProperty("--sidebar-ring");
    };
  }, [organization?.primary_color]);

  return (
    <OrgContext.Provider value={{ profile, organization, settings, loading, refreshProfile, refreshOrg, refreshSettings, updateProfile, updateOrg, updateSettings, firstName }}>
      {children}
    </OrgContext.Provider>
  );
}
