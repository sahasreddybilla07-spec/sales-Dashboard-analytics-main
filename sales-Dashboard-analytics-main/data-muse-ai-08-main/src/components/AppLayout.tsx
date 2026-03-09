import { AppSidebar } from "@/components/AppSidebar";
import { ChatSidebar } from "@/components/ChatSidebar";
import { useState } from "react";
import { Bot, X } from "lucide-react";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <AppSidebar />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-6">
          <button
            onClick={() => {
              const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true });
              document.dispatchEvent(event);
            }}
            className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary"
          >
            <span>Search…</span>
            <kbd className="pointer-events-none rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
          </button>
          <button
            onClick={() => setChatOpen(!chatOpen)}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
              chatOpen
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            }`}
          >
            {chatOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Bot className="h-4 w-4" />
            )}
            <span>Data Assistant</span>
          </button>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* Page content */}
          <main className="flex-1 overflow-auto p-6">{children}</main>

          {/* Chat sidebar */}
          {chatOpen && <ChatSidebar onClose={() => setChatOpen(false)} />}
        </div>
      </div>
    </div>
  );
}
