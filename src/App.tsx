import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  Search, 
  Globe, 
  Settings, 
  History, 
  Bookmark, 
  Shield, 
  Code, 
  Terminal, 
  Network, 
  Layers,
  Menu,
  MoreVertical,
  Share2,
  Trash2,
  Lock,
  Eye,
  EyeOff,
  Download,
  Info,
  Star
} from "lucide-react";
import { Tab, DevLog, NetworkRequest, SessionData } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle, 
  SheetTrigger 
} from "@/components/ui/sheet";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { auth, db } from "@/lib/firebase";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, query, where, getDocs, serverTimestamp } from "firebase/firestore";
import axios from "axios";

const INITIAL_URL = "https://www.google.com";

export default function BrowserShell() {
  const [user, setUser] = useState<any>(null);
  const [tabs, setTabs] = useState<Tab[]>([{
    id: "1",
    url: INITIAL_URL,
    title: "Google Search",
    isLoading: false,
    isActive: true,
    history: [INITIAL_URL],
    historyIndex: 0
  }]);
  const [activeTabId, setActiveTabId] = useState("1");
  const [urlInput, setUrlInput] = useState(INITIAL_URL);
  const [showTabs, setShowTabs] = useState(false);
  const [isIncognito, setIsIncognito] = useState(false);
  const [isDesktopMode, setIsDesktopMode] = useState(false);
  const [showDevTools, setShowDevTools] = useState(false);
  const [devLogs, setDevLogs] = useState<DevLog[]>([]);
  const [networkRequests, setNetworkRequests] = useState<NetworkRequest[]>([]);
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);

  const activeTab = tabs.find(t => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    setUrlInput(activeTab.url);
    // Add log when URL changes
    addLog(`Navigating to: ${activeTab.url}`, "info");
  }, [activeTabId, activeTab.url]);

  // Auth & Initial Data
  useEffect(() => {
    signInAnonymously(auth).catch(console.error);
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        fetchBookmarks(u.uid);
      }
    });
    return () => unsubscribe();
  }, []);

  // Handle message from proxied iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'URL_CHANGE') {
        updateTabUrl(activeTabId, event.data.url);
        fetchSessions(); // Refresh sessions when URL changes
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [activeTabId]);

  const addLog = (message: string, type: DevLog["type"] = "log") => {
    setDevLogs(prev => [{
      message,
      type,
      timestamp: new Date().toLocaleTimeString()
    }, ...prev].slice(0, 50));
  };

  const fetchSessions = async () => {
    try {
      const response = await axios.get("/api/sessions");
      setSessions(response.data);
    } catch (e) {
      addLog("Failed to fetch sessions from server", "error");
    }
  };

  const fetchBookmarks = async (uid: string) => {
    try {
      const q = query(collection(db, "bookmarks"), where("userId", "==", uid));
      const snap = await getDocs(q);
      setBookmarks(snap.docs.map(d => d.data()));
    } catch (e) {
      console.error(e);
    }
  };

  const saveBookmark = async () => {
    if (!user) return;
    try {
      await addDoc(collection(db, "bookmarks"), {
        url: activeTab.url,
        title: activeTab.title || activeTab.url,
        userId: user.uid,
        timestamp: serverTimestamp()
      });
      fetchBookmarks(user.uid);
      addLog(`Bookmarked: ${activeTab.url}`, "info");
    } catch (e) {
      addLog("Failed to save bookmark", "error");
    }
  };

  const addTab = (url = INITIAL_URL) => {
    const newId = Math.random().toString(36).substring(7);
    const newTab: Tab = {
      id: newId,
      url,
      title: "New Tab",
      isLoading: false,
      isActive: true,
      history: [url],
      historyIndex: 0
    };
    setTabs(prev => prev.map(t => ({ ...t, isActive: false })).concat(newTab));
    setActiveTabId(newId);
    setShowTabs(false);
    addLog(`New tab created: ${url}`, "info");
  };

  const closeTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      updateTabUrl(id, INITIAL_URL);
      return;
    }
    const newTabs = tabs.filter(t => t.id !== id);
    if (id === activeTabId) {
      const lastIndex = tabs.findIndex(t => t.id === id);
      const nextTab = newTabs[lastIndex] || newTabs[lastIndex - 1];
      setActiveTabId(nextTab.id);
    }
    setTabs(newTabs);
  };

  const updateTabUrl = (id: string, url: string) => {
    setTabs(prev => prev.map(t => {
      if (t.id === id) {
        const newHistory = [...t.history.slice(0, t.historyIndex + 1), url];
        return { 
          ...t, 
          url, 
          history: newHistory, 
          historyIndex: newHistory.length - 1,
          isLoading: false 
        };
      }
      return t;
    }));
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let url = urlInput;
    if (!url.startsWith("http")) {
      if (url.includes(".") && !url.includes(" ")) {
        url = "https://" + url;
      } else {
        url = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
      }
    }
    updateTabUrl(activeTabId, url);
  };

  const goBack = () => {
    if (activeTab.historyIndex > 0) {
      const prevUrl = activeTab.history[activeTab.historyIndex - 1];
      setTabs(prev => prev.map(t => t.id === activeTabId ? { ...t, historyIndex: t.historyIndex - 1, url: prevUrl } : t));
    }
  };

  const goForward = () => {
    if (activeTab.historyIndex < activeTab.history.length - 1) {
      const nextUrl = activeTab.history[activeTab.historyIndex + 1];
      setTabs(prev => prev.map(t => t.id === activeTabId ? { ...t, historyIndex: t.historyIndex + 1, url: nextUrl } : t));
    }
  };

  return (
    <div className={cn(
      "fixed inset-0 flex flex-col transition-colors duration-300 antialiased",
      isIncognito ? "dark bg-slate-950" : "bg-slate-100"
    )}>
      {/* Top Header / Search Bar */}
      <header className="px-4 pt-3 pb-2 bg-white border-b border-slate-100 flex flex-col gap-2 safe-top shadow-[0_1px_3px_0_rgba(0,0,0,0.05)]">
        <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 px-1 select-none">
          <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <div className="flex gap-1 items-center">
            <span>5G</span>
            <div className="w-4 h-2 bg-slate-400 rounded-xs"></div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center bg-slate-100/80 rounded-full h-9 px-4 border border-slate-200/50 shadow-inner group focus-within:ring-2 ring-primary/10 transition-all focus-within:bg-white focus-within:border-primary/20">
            {isIncognito ? <EyeOff size={14} className="text-muted-foreground mr-2" /> : <Lock size={12} className="text-slate-600 mr-2" />}
            <form onSubmit={handleUrlSubmit} className="flex-1">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="bg-transparent border-none outline-none w-full text-[13px] font-medium text-slate-800 placeholder-slate-400"
                placeholder="github.com/trending"
              />
            </form>
            <div className="flex items-center gap-2.5">
              <Star 
                size={16} 
                className={cn(
                  "cursor-pointer transition-colors", 
                  bookmarks.some(b => b.url === activeTab.url) ? "text-yellow-500 fill-yellow-500" : "text-slate-400 hover:text-yellow-500"
                )} 
                onClick={saveBookmark}
              />
              <RotateCcw 
                size={16} 
                className="text-slate-400 cursor-pointer hover:rotate-180 transition-transform duration-500" 
                onClick={() => updateTabUrl(activeTabId, activeTab.url)}
              />
            </div>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full text-slate-500 hover:text-slate-900">
                <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-[10px] font-bold border border-slate-100">
                  {tabs.length}
                </div>
              </Button>
            </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => addTab()}>
              <Plus className="mr-2 h-4 w-4" /> New Tab
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setIsIncognito(!isIncognito); addTab(); }}>
              <Shield className="mr-2 h-4 w-4" /> {isIncognito ? "Exit Incognito" : "New Incognito Tab"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsDesktopMode(!isDesktopMode)}>
              <Layers className="mr-2 h-4 w-4" /> {isDesktopMode ? "Mobile Site" : "Desktop Site"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setShowDevTools(true)}>
              <Code className="mr-2 h-4 w-4" /> Developer Tools
            </DropdownMenuItem>
            <DropdownMenuItem>
              <History className="mr-2 h-4 w-4" /> History
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Download className="mr-2 h-4 w-4" /> Downloads
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" /> Settings
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden bg-white">
        <div className="absolute inset-0 w-full h-full">
          {tabs.map((tab) => (
            <div 
              key={tab.id}
              className={cn(
                "absolute inset-0 w-full h-full transition-opacity duration-300",
                tab.id === activeTabId ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              )}
            >
              <iframe
                src={`/api/proxy?url=${encodeURIComponent(tab.url)}${isDesktopMode ? '&desktop=true' : ''}`}
                className="w-full h-full border-none"
                title={tab.title}
                referrerPolicy="no-referrer"
              />
            </div>
          ))}
        </div>

        {/* Tab Switcher Overlay */}
        <AnimatePresence>
          {showTabs && (
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-50 bg-slate-100/95 backdrop-blur-xl p-6 overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Tabs</h2>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => addTab()} className="rounded-full">
                    <Plus size={18} className="mr-1" /> New
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setShowTabs(false)}>
                    <X size={24} />
                  </Button>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {tabs.map((tab) => (
                  <motion.div
                    key={tab.id}
                    layoutId={`tab-${tab.id}`}
                    onClick={() => { setActiveTabId(tab.id); setShowTabs(false); }}
                    className={cn(
                      "aspect-[3/4] bg-white rounded-2xl border-2 shadow-lg overflow-hidden relative group cursor-pointer",
                      tab.id === activeTabId ? "border-primary" : "border-transparent"
                    )}
                  >
                    <div className="p-3 border-b flex items-center justify-between bg-slate-50">
                      <span className="text-xs font-semibold truncate max-w-[80px]">{tab.title}</span>
                      <X 
                        size={16} 
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        onClick={(e) => closeTab(tab.id, e)}
                      />
                    </div>
                    <div className="flex-1 bg-slate-200 flex items-center justify-center">
                      <Globe size={40} className="text-slate-400 opacity-20" />
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="h-16 border-t border-slate-100 bg-white flex items-center justify-around px-2 pb-safe">
        <Button variant="ghost" size="icon" onClick={goBack} disabled={activeTab.historyIndex === 0} className="text-slate-400">
          <ChevronLeft size={24} />
        </Button>
        <Button variant="ghost" size="icon" onClick={goForward} disabled={activeTab.historyIndex === activeTab.history.length - 1} className="text-slate-400">
          <ChevronRight size={24} />
        </Button>
        <Button 
          variant="ghost"
          size="icon"
          onClick={() => setShowTabs(true)}
          className="text-blue-600"
        >
          <Search size={24} fill="currentColor" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => addTab()} className="text-slate-400">
          <Plus size={24} />
        </Button>
        <Sheet open={showDevTools} onOpenChange={setShowDevTools}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-slate-400">
              <MoreVertical size={24} />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[80vh] px-0 bg-white text-slate-900 border-t border-slate-200 rounded-t-[32px] overflow-hidden shadow-2xl">
            <SheetHeader className="px-6 py-3 border-b bg-slate-50 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <SheetTitle className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Titan Inspector Pro
                </SheetTitle>
              </div>
              <div className="flex items-center gap-4 text-[10px] font-medium text-slate-500">
                <span>Android 15 (Pixel 8)</span>
                <span className="text-green-600 font-bold">● Connected</span>
              </div>
            </SheetHeader>
            <Tabs defaultValue="console" className="w-full flex flex-col h-full" onValueChange={(val) => val === 'sessions' && fetchSessions()}>
              <TabsList className="w-full justify-start bg-white border-b px-4 h-10 gap-6 rounded-none">
                <TabsTrigger value="console" className="h-full border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 bg-transparent rounded-none text-[11px] font-bold uppercase tracking-tighter">Console</TabsTrigger>
                <TabsTrigger value="network" className="h-full border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 bg-transparent rounded-none text-[11px] font-bold uppercase tracking-tighter">Network</TabsTrigger>
                <TabsTrigger value="sessions" className="h-full border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 bg-transparent rounded-none text-[11px] font-bold uppercase tracking-tighter">Cookies</TabsTrigger>
                <TabsTrigger value="source" className="h-full border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 bg-transparent rounded-none text-[11px] font-bold uppercase tracking-tighter">Inspector</TabsTrigger>
              </TabsList>
              
              <TabsContent value="console" className="flex-1 m-0 bg-slate-50">
                <div className="m-4 bg-white border rounded shadow-sm flex flex-col h-full overflow-hidden">
                  <div className="h-full bg-slate-900 p-3 font-mono text-[11px] overflow-hidden flex flex-col">
                    <div className="flex justify-between items-center mb-2 border-b border-slate-700 pb-1 text-slate-500 uppercase text-[9px] font-bold">
                      <span>Console Log</span>
                      <span>{devLogs.filter(l => l.type === "error").length} Errors</span>
                    </div>
                    <ScrollArea className="flex-1">
                      <div className="space-y-1 text-slate-300">
                        <p><span className="text-blue-400 font-bold">[Titan]</span> Browser Engine Initialized v4.2.1</p>
                        {devLogs.map((log, i) => (
                          <p key={i} className={cn(
                            log.type === "error" ? "text-red-400 bg-red-400/10 border-l-2 border-red-400 pl-1" : 
                            log.type === "warn" ? "text-yellow-400 bg-yellow-400/10 border-l-2 border-yellow-400 pl-1" : 
                            "text-slate-300"
                          )}>
                            <span className="opacity-40 mr-2 text-[9px]">{log.timestamp}</span>
                            {log.message}
                          </p>
                        ))}
                        <p className="text-slate-500 animate-pulse mt-2">_</p>
                      </div>
                    </ScrollArea>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="network" className="flex-1 m-0 bg-slate-50">
                <div className="m-4 bg-white border rounded shadow-sm flex-1 overflow-hidden">
                  <ScrollArea className="h-full">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead className="bg-slate-100 border-b text-slate-600 sticky top-0 uppercase tracking-widest text-[9px] font-black">
                        <tr className="h-8">
                          <th className="px-3 border-r border-slate-200">Method</th>
                          <th className="px-3 border-r border-slate-200">Status</th>
                          <th className="px-3 border-r border-slate-200">Name</th>
                          <th className="px-3 border-r border-slate-200">Type</th>
                          <th className="px-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y font-mono text-slate-700">
                        <tr className="hover:bg-blue-50/50 transition-colors">
                          <td className="px-3 py-1.5 text-blue-600 font-bold">GET</td>
                          <td className="px-3 py-1.5 text-green-600">200</td>
                          <td className="px-3 py-1.5 truncate max-w-[120px]">{new URL(activeTab.url).pathname}</td>
                          <td className="px-3 py-1.5 text-slate-500">doc</td>
                          <td className="px-3 py-1.5 text-slate-500">124ms</td>
                        </tr>
                        <tr className="bg-slate-50/50 hover:bg-blue-50/50 transition-colors border-l-2 border-l-blue-400">
                          <td className="px-3 py-1.5 text-blue-600 font-bold">GET</td>
                          <td className="px-3 py-1.5 text-green-600">200</td>
                          <td className="px-3 py-1.5 truncate max-w-[120px]">main.min.js</td>
                          <td className="px-3 py-1.5 text-slate-500">script</td>
                          <td className="px-3 py-1.5 text-slate-500">42ms</td>
                        </tr>
                        <tr className="hover:bg-blue-50/50 transition-colors">
                          <td className="px-3 py-1.5 text-blue-600 font-bold">GET</td>
                          <td className="px-3 py-1.5 text-yellow-600">304</td>
                          <td className="px-3 py-1.5 truncate max-w-[120px]">styles.css</td>
                          <td className="px-3 py-1.5 text-slate-500">css</td>
                          <td className="px-3 py-1.5 text-slate-500">18ms</td>
                        </tr>
                      </tbody>
                    </table>
                  </ScrollArea>
                </div>
              </TabsContent>

              <TabsContent value="sessions" className="flex-1 m-0 bg-slate-50 p-4">
                <div className="grid grid-cols-1 gap-4">
                  {sessions.length === 0 && (
                    <div className="text-center py-20 text-slate-400 text-xs flex flex-col items-center">
                      <Shield size={32} className="mb-2 opacity-10" />
                      No sessions captured.
                    </div>
                  )}
                  {sessions.map((s, idx) => (
                    <div key={idx} className="bg-white p-3 rounded border shadow-sm flex flex-col gap-2">
                       <div className="flex justify-between items-center">
                        <p className="text-[10px] uppercase font-bold text-slate-400">Active Site</p>
                        <span className="text-[10px] text-indigo-600 font-bold">{s.domain}</span>
                      </div>
                      <div className="space-y-1">
                        {s.cookies.slice(0, 3).map((c, i) => (
                          <div key={i} className="flex justify-between text-[11px] font-mono border-b border-dotted border-slate-100 last:border-0 pb-1">
                            <span className="text-slate-500 truncate max-w-[100px]">{c.split('=')[0]}</span>
                            <span className="text-slate-800 truncate max-w-[150px]">{c.split('=')[1]?.split(';')[0]}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  
                  <div className="bg-white p-3 rounded border shadow-sm border-dashed border-slate-300 flex flex-col items-center justify-center py-6">
                    <p className="text-[10px] uppercase font-bold text-slate-300">Security Score</p>
                    <div className="text-3xl font-light text-green-600 mt-1">A+</div>
                    <p className="text-[9px] text-slate-400 mt-1 uppercase tracking-tighter">HSTS Active • Encrypted Tunnel</p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="source" className="m-0">
                <ScrollArea className="h-[60vh] p-4 font-mono text-sm bg-slate-950">
                  <div className="text-slate-500 select-none">
                    <pre className="text-green-500/80">
                      {`// Nexus Source Viewer\n// Inspecting: ${activeTab.url}\n\nLoading source data...\n[DOM Tree Placeholder]\n\n<body>\n  <nav>...</nav>\n  <main>\n    <h1>Nexus Port Ready</h1>\n  </main>\n</body>`}
                    </pre>
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </SheetContent>
        </Sheet>
      </nav>
      
      <div className="h-1 bg-slate-200 w-32 mx-auto mb-2 rounded-full mt-2 ring-1 ring-slate-100 shadow-sm"></div>
      
      {/* Styles for safe areas and animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        .safe-top { padding-top: max(0.5rem, env(safe-area-inset-top)); }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        input:focus { ring: 0; outline: none; }
        .status-bar { height: 24px; }
      `}} />
    </div>
  );
}
