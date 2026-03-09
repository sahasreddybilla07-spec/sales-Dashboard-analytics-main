import { supabase } from "@/integrations/supabase/client";

export async function logAudit(
  userId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata?: Record<string, any>
) {
  try {
    await supabase.from("audit_logs").insert({
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      metadata: metadata || {},
    });
  } catch {
    // Silent fail — audit logging should never break the app
  }
}
