import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Briefcase, Building2, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const INDUSTRIES = [
  "Technology", "Finance", "Healthcare", "Retail", "Manufacturing",
  "Education", "Real Estate", "Marketing", "Logistics", "Other",
];

interface OnboardingModalProps {
  open: boolean;
  onComplete: () => void;
}

export function OnboardingModal({ open, onComplete }: OnboardingModalProps) {
  const { user } = useAuth();
  const { refreshProfile, refreshOrg, refreshSettings } = useUserProfile();
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [saving, setSaving] = useState(false);

  const handleFinish = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // Create organization
      const { data: orgData, error: orgErr } = await supabase
        .from("organizations")
        .insert({
          owner_id: user.id,
          company_name: companyName || "My Company",
          industry_type: industry,
        } as any)
        .select("id")
        .single();
      if (orgErr) throw orgErr;

      // Update profile
      await supabase.from("profiles").update({
        first_name: firstName,
        last_name: lastName,
        job_title: jobTitle,
        display_name: `${firstName} ${lastName}`.trim() || undefined,
        organization_id: orgData.id,
        updated_at: new Date().toISOString(),
      } as any).eq("id", user.id);

      // Mark onboarding complete
      await supabase.from("user_settings").update({
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      } as any).eq("user_id", user.id);

      await Promise.all([refreshProfile(), refreshOrg(), refreshSettings()]);
      toast.success(`Welcome aboard, ${firstName}! 🎉`);
      onComplete();
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    {
      icon: Sparkles,
      title: "What's your name?",
      subtitle: "We'll personalize your experience",
      content: (
        <div className="space-y-3">
          <Input placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
      ),
      valid: firstName.trim().length > 0,
    },
    {
      icon: Briefcase,
      title: "What do you do?",
      subtitle: "This helps our AI give better insights",
      content: (
        <Input placeholder="e.g. Data Analyst, Product Manager" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
      ),
      valid: true,
    },
    {
      icon: Building2,
      title: "Tell us about your company",
      subtitle: "We'll tailor the AI to your industry",
      content: (
        <div className="space-y-3">
          <Input placeholder="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Select value={industry} onValueChange={setIndustry}>
            <SelectTrigger>
              <SelectValue placeholder="Select your industry" />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((ind) => (
                <SelectItem key={ind} value={ind}>{ind}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ),
      valid: true,
    },
  ];

  const current = steps[step];

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md [&>button]:hidden" onPointerDownOutside={(e) => e.preventDefault()}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="space-y-6 py-2"
          >
            {/* Progress */}
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-border"}`} />
              ))}
            </div>

            {/* Icon */}
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mx-auto">
              <current.icon className="h-7 w-7 text-primary" />
            </div>

            {/* Title */}
            <div className="text-center">
              <h2 className="text-lg font-bold text-foreground">{current.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{current.subtitle}</p>
            </div>

            {/* Content */}
            {current.content}

            {/* Actions */}
            <div className="flex gap-2 justify-end">
              {step > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>Back</Button>
              )}
              {step < steps.length - 1 ? (
                <Button size="sm" disabled={!current.valid} onClick={() => setStep(step + 1)}>
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button size="sm" disabled={saving} onClick={handleFinish}>
                  {saving ? "Setting up..." : "Get Started 🚀"}
                </Button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
