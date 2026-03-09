import { AppLayout } from "@/components/AppLayout";
import { Bot, MessageSquare, Sparkles } from "lucide-react";

const Assistant = () => {
  return (
    <AppLayout>
      <div className="flex h-full items-center justify-center">
        <div className="text-center space-y-4 max-w-md">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Bot className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-lg font-bold text-foreground">AI Data Assistant</h2>
          <p className="text-sm text-muted-foreground">
            Click the <strong>"Data Assistant"</strong> button in the top bar to open the AI chat panel. 
            Upload datasets in the Data Center first for personalized insights.
          </p>
          <div className="flex flex-col gap-2 text-left rounded-xl bg-secondary/50 p-4">
            <p className="text-xs font-semibold text-foreground mb-1">Try asking:</p>
            {[
              "What are the top trends in my data?",
              "Summarize the key metrics from my latest dataset",
              "What's the average value of [column]?",
              "Compare this month's data vs last month",
            ].map((q) => (
              <div key={q} className="flex items-start gap-2">
                <MessageSquare className="h-3 w-3 mt-0.5 text-primary shrink-0" />
                <span className="text-xs text-muted-foreground">{q}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default Assistant;
