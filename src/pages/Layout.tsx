import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, FolderOpen, Users, FileText, LogOut, Settings, ChevronDown, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { QbDLogo } from "@/components/QbDLogo";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userRole, signOut, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    navigate("/auth");
    return null;
  }

  const isActive = (path: string) => {
    if (path === "/" && location.pathname === "/") return true;
    if (path !== "/" && location.pathname.startsWith(path)) return true;
    return false;
  };

  const getRoleDisplay = (role: string | null) => {
    if (!role) return "Client";
    return role.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  const getRoleBadgeVariant = (role: string | null): "default" | "secondary" | "destructive" | "outline" => {
    if (role === "admin" || role === "superuser") return "default";
    if (role === "customer_admin") return "secondary";
    return "outline";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <header className="border-b border-border/40 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <QbDLogo variant="compact" />
            <nav className="flex items-center gap-2 flex-wrap">
              {(userRole === "admin" || userRole === "superuser") ? (
                <>
                  <Button 
                    variant={isActive("/") && location.pathname === "/" ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/")}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Dashboard</span>
                  </Button>
                  <Button 
                    variant={isActive("/projects") ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/projects")}
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>Projects</span>
                  </Button>
                  <Button 
                    variant={isActive("/team") ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/team")}
                  >
                    <Users className="h-4 w-4" />
                    <span>Team</span>
                  </Button>
                  <Button 
                    variant={isActive("/settings") ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/settings")}
                  >
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </Button>
                </>
              ) : userRole === "customer_admin" ? (
                <>
                  <Button 
                    variant={isActive("/") && location.pathname === "/" ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/")}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Dashboard</span>
                  </Button>
                  <Button 
                    variant={isActive("/projects") ? "default" : "ghost"} 
                    size="sm" 
                    className="gap-2"
                    onClick={() => navigate("/projects")}
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>Projects</span>
                  </Button>
                </>
              ) : userRole === "user" ? (
                <Button 
                  variant={isActive("/projects") ? "default" : "ghost"} 
                  size="sm" 
                  className="gap-2"
                  onClick={() => navigate("/projects")}
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>Projects</span>
                </Button>
              ) : (
                <Button 
                  variant={isActive("/client-portal") ? "default" : "ghost"} 
                  size="sm" 
                  className="gap-2"
                  onClick={() => navigate("/client-portal")}
                >
                  <FileText className="h-4 w-4" />
                  <span>Submit Documents</span>
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">{user?.email?.split('@')[0]}</span>
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 bg-card border-border z-50">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user?.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant={getRoleBadgeVariant(userRole)} className="text-xs">
                          {getRoleDisplay(userRole)}
                        </Badge>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="cursor-pointer">
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  );
};

export default Index;
