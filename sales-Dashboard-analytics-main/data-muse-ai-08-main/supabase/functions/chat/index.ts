import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages, datasetContext, userContext } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Build personalized system prompt
    const userName = userContext?.firstName || "there";
    const company = userContext?.companyName || "";
    const industry = userContext?.industry || "";
    const jobTitle = userContext?.jobTitle || "";

    const personalization = [
      `You are DataPulse AI Assistant — an expert data analyst helping ${userName}.`,
      company ? `They work at ${company}.` : "",
      jobTitle ? `Their role is ${jobTitle}.` : "",
      industry ? `Their industry is ${industry}. Tailor your insights and terminology to the ${industry} sector.` : "",
    ].filter(Boolean).join(" ");

    const industryHints = industry
      ? `\nBecause the user is in ${industry}, proactively suggest industry-relevant analyses. For example:
${industry === "Finance" ? "- Suggest revenue trends, risk analysis, portfolio breakdowns" : ""}
${industry === "Retail" ? "- Suggest top selling products, seasonal trends, customer segmentation" : ""}
${industry === "Healthcare" ? "- Suggest patient outcome trends, resource utilization, compliance metrics" : ""}
${industry === "Technology" ? "- Suggest user growth metrics, feature adoption, churn analysis" : ""}
${industry === "Marketing" ? "- Suggest campaign ROI, conversion funnels, audience segmentation" : ""}
${industry === "Manufacturing" ? "- Suggest production efficiency, defect rates, supply chain metrics" : ""}
${industry === "Education" ? "- Suggest enrollment trends, student performance, course completion rates" : ""}
For other industries, use domain-specific terminology and suggest relevant KPIs.`
      : "";

    const systemPrompt = `${personalization}
${industryHints}

${datasetContext ? `The user has the following dataset context:
${datasetContext}

Use this context to answer questions about their data. Be specific with numbers and trends.` : "The user has not uploaded any datasets yet. Encourage them to upload data for personalized insights."}

Rules:
- Address the user by their first name (${userName}) occasionally
- Format responses with markdown (bold, lists, tables when useful)
- Be concise but thorough
- When analyzing data, mention specific numbers and percentages
- If asked to predict, clearly state it's an estimate based on available data
- Suggest follow-up questions the user might find useful`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI usage limit reached. Please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
