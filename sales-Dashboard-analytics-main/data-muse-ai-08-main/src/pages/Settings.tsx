import { AppLayout } from "@/components/AppLayout";
import { User, Shield, Palette, LogOut, Moon, Sun, Building2, Upload as UploadIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BRAND_COLORS = [
  { label: "Cyan", value: "190 80% 42%" },
  { label: "Blue", value: "220 80% 50%" },
  { label: "Purple", value: "270 60% 55%" },
  { label: "Rose", value: "340 65% 55%" },
  { label: "Green", value: "150 60% 40%" },
  { label: "Orange", value: "25 90% 55%" },
  { label: "Teal", value: "170 70% 40%" },
  { label: "Indigo", value: "240 60% 55%" },
];

const SettingsPage = () => {
  const { user, signOut } = useAuth();
  const { profile, organization, settings, updateProfile, updateOrg, updateSettings, firstName } = useUserProfile();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(profile?.display_name || "");
  const [fName, setFName] = useState(profile?.first_name || "");
  const [lName, setLName] = useState(profile?.last_name || "");
  const [jobTitle, setJobTitle] = useState(profile?.job_title || "");
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Org state
  const [companyName, setCompanyName] = useState(organization?.company_name || "");
  const [industry, setIndustry] = useState(organization?.industry_type || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = async () => {
    setSaving(true);
    await updateProfile({
      display_name: `${fName} ${lName}`.trim() || displayName,
      first_name: fName,
      last_name: lName,
      job_title: jobTitle,
    } as any);
    setSaving(false);
    toast.success("Profile updated!");
  };

  const handleSaveOrg = async () => {
    if (!organization) {
      // Create org
      if (!user) return;
      const { data, error } = await supabase.from("organizations").insert({
        owner_id: user.id,
        company_name: companyName,
        industry_type: industry,
      } as any).select("id").single();
      if (error) { toast.error("Failed to create company"); return; }
      await updateProfile({ organization_id: data.id } as any);
      toast.success("Company created!");
      return;
    }
    await updateOrg({ company_name: companyName, industry_type: industry } as any);
    toast.success("Company updated!");
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !organization) return;
    setUploadingLogo(true);
    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: upErr } = await supabase.storage.from("brand-assets").upload(filePath, file);
    if (upErr) { toast.error("Upload failed"); setUploadingLogo(false); return; }
    const { data } = supabase.storage.from("brand-assets").getPublicUrl(filePath);
    await updateOrg({ brand_logo_url: data.publicUrl } as any);
    setUploadingLogo(false);
    toast.success("Logo uploaded!");
    e.target.value = "";
  };

  const handleColorChange = async (color: string) => {
    await updateOrg({ primary_color: color } as any);
    toast.success("Brand color updated!");
  };

  const handleThemeToggle = async () => {
    const newTheme = settings?.theme_preference === "dark" ? "light" : "dark";
    await updateSettings({ theme_preference: newTheme });
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);
    if (error) toast.error(error.message);
    else { toast.success("Password updated!"); setNewPassword(""); }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your account and preferences</p>
        </div>

        {/* Profile */}
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Profile</h2>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">First Name</label>
              <Input value={fName} onChange={(e) => setFName(e.target.value)} className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Last Name</label>
              <Input value={lName} onChange={(e) => setLName(e.target.value)} className="mt-1" />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Job Title</label>
              <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Data Analyst" className="mt-1" />
            </div>
          </div>
          <Button onClick={handleSaveProfile} disabled={saving} size="sm" className="mt-3">
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </div>

        {/* Company Brand */}
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Company Brand</h2>
              <p className="text-xs text-muted-foreground">White-label your experience</p>
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Company Name</label>
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Industry</label>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select industry" />
                </SelectTrigger>
                <SelectContent>
                  {["Technology", "Finance", "Healthcare", "Retail", "Manufacturing", "Education", "Real Estate", "Marketing", "Logistics", "Other"].map((ind) => (
                    <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Company Logo</label>
              <div className="flex items-center gap-3 mt-1">
                {organization?.brand_logo_url && (
                  <img src={organization.brand_logo_url} alt="Logo" className="h-10 w-10 rounded-lg object-cover border border-border" />
                )}
                <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                <Button size="sm" variant="outline" disabled={uploadingLogo} onClick={() => logoRef.current?.click()}>
                  <UploadIcon className="h-3.5 w-3.5 mr-1.5" />
                  {uploadingLogo ? "Uploading..." : "Upload Logo"}
                </Button>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-2 block">Brand Color</label>
              <div className="flex flex-wrap gap-2">
                {BRAND_COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => handleColorChange(c.value)}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      organization?.primary_color === c.value ? "border-foreground scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: `hsl(${c.value})` }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
            <Button onClick={handleSaveOrg} size="sm">{organization ? "Save Company" : "Create Company"}</Button>
          </div>
        </div>

        {/* Appearance */}
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Palette className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
              <p className="text-xs text-muted-foreground">Theme preference (persisted)</p>
            </div>
          </div>
          <button
            onClick={handleThemeToggle}
            className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:bg-secondary/50"
          >
            {settings?.theme_preference === "dark" ? (
              <Moon className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Sun className="h-4 w-4 text-warning" />
            )}
            <div className="text-left">
              <p className="text-sm font-medium text-foreground">
                {settings?.theme_preference === "dark" ? "Dark Mode" : "Light Mode"}
              </p>
              <p className="text-xs text-muted-foreground">Click to toggle</p>
            </div>
          </button>
        </div>

        {/* Security */}
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Shield className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Security</h2>
              <p className="text-xs text-muted-foreground">Update your password</p>
            </div>
          </div>
          <div className="space-y-3">
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" />
            <Button onClick={handleChangePassword} disabled={changingPassword} size="sm" variant="outline">
              {changingPassword ? "Updating..." : "Change Password"}
            </Button>
          </div>
        </div>

        {/* Sign Out */}
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/10">
                <LogOut className="h-4 w-4 text-destructive" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Sign Out</h2>
                <p className="text-xs text-muted-foreground">Log out of your account</p>
              </div>
            </div>
            <Button onClick={handleSignOut} variant="destructive" size="sm">Sign Out</Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default SettingsPage;
