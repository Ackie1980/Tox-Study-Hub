import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Users as UsersIcon, KeyRound, Building2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

type AppRole = Database["public"]["Enums"]["app_role"];

interface User {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: AppRole;
  groups: string[];
  company_id: string | null;
  company_name: string | null;
}

interface Group {
  id: string;
  name: string;
  description: string | null;
}

interface Company {
  id: string;
  name: string;
}

export const UserManagement = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [selectedRole, setSelectedRole] = useState<AppRole>("client");
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [companyDialogOpen, setCompanyDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userGroups, setUserGroups] = useState<string[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<string>("");
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
    fetchGroups();
    fetchCompanies();
  }, []);

  const fetchUsers = async () => {
    const { data: profiles } = await supabase.from("profiles").select("*, companies(name)");
    const { data: roles } = await supabase.from("user_roles").select("*");
    const { data: userGroups } = await supabase.from("user_groups").select("user_id, group_id, groups(name)");

    if (profiles && roles) {
      const usersData = profiles.map((profile) => {
        const userRole = roles.find((r) => r.user_id === profile.user_id);
        const userGroupData = userGroups?.filter((ug) => ug.user_id === profile.user_id) || [];
        return {
          id: profile.id,
          user_id: profile.user_id,
          email: profile.email,
          full_name: profile.full_name,
          role: userRole?.role || "client",
          groups: userGroupData.map((ug) => (ug.groups as { name: string } | null)?.name || "").filter(Boolean),
          company_id: profile.company_id,
          company_name: (profile.companies as { name: string } | null)?.name || null,
        };
      });
      setUsers(usersData as User[]);
    }
  };

  const fetchGroups = async () => {
    const { data } = await supabase.from("groups").select("*");
    if (data) setGroups(data);
  };

  const fetchCompanies = async () => {
    const { data } = await supabase.from("companies").select("id, name").order("name");
    if (data) setCompanies(data);
  };

  const createUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast({ title: "Error", description: "Not authenticated", variant: "destructive" });
      return;
    }

    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-user`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        fullName,
        role: selectedRole,
        groupIds: selectedGroups,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast({ title: "Error creating user", description: result.error, variant: "destructive" });
      return;
    }

    toast({ title: "User created successfully" });
    setOpen(false);
    setEmail("");
    setPassword("");
    setFullName("");
    setSelectedRole("client");
    setSelectedGroups([]);
    fetchUsers();
  };

  const updateUserRole = async (userId: string, newRole: AppRole) => {
    const { error } = await supabase.from("user_roles").update({ role: newRole }).eq("user_id", userId);

    if (error) {
      toast({ title: "Error updating role", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Role updated successfully" });
      fetchUsers();
    }
  };

  const deleteUser = async (userId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast({ title: "Error", description: "Not authenticated", variant: "destructive" });
      return;
    }

    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-user`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast({ title: "Error deleting user", description: result.error, variant: "destructive" });
    } else {
      toast({ title: "User deleted successfully" });
      fetchUsers();
    }
  };

  const resetUserPassword = async (email: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast({ title: "Error", description: "Not authenticated", variant: "destructive" });
      return;
    }

    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reset-user-password`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast({ title: "Error sending password reset", description: result.error, variant: "destructive" });
    } else {
      toast({ title: "Password reset email sent", description: `Reset email sent to ${email}` });
    }
  };

  const openCompanyDialog = (user: User) => {
    setSelectedUser(user);
    setSelectedCompany(user.company_id || "");
    setCompanyDialogOpen(true);
  };

  const updateUserCompany = async () => {
    if (!selectedUser) return;

    const { error } = await supabase
      .from("profiles")
      .update({ company_id: selectedCompany || null })
      .eq("user_id", selectedUser.user_id);

    if (error) {
      toast({ title: "Error updating company", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Company updated successfully" });
      setCompanyDialogOpen(false);
      fetchUsers();
    }
  };

  const openGroupDialog = async (user: User) => {
    setSelectedUser(user);
    const { data } = await supabase
      .from("user_groups")
      .select("group_id")
      .eq("user_id", user.user_id);
    
    if (data) {
      setUserGroups(data.map((ug) => ug.group_id));
    }
    setGroupDialogOpen(true);
  };

  const toggleUserGroup = async (groupId: string) => {
    if (!selectedUser) return;

    const isInGroup = userGroups.includes(groupId);

    if (isInGroup) {
      const { error } = await supabase
        .from("user_groups")
        .delete()
        .eq("user_id", selectedUser.user_id)
        .eq("group_id", groupId);

      if (error) {
        toast({ title: "Error removing from group", description: error.message, variant: "destructive" });
      } else {
        setUserGroups(userGroups.filter((id) => id !== groupId));
        toast({ title: "User removed from group" });
        fetchUsers();
      }
    } else {
      const { error } = await supabase
        .from("user_groups")
        .insert([{ user_id: selectedUser.user_id, group_id: groupId }]);

      if (error) {
        toast({ title: "Error adding to group", description: error.message, variant: "destructive" });
      } else {
        setUserGroups([...userGroups, groupId]);
        toast({ title: "User added to group" });
        fetchUsers();
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">User Management</h2>
          <p className="text-sm text-muted-foreground">Create and manage user accounts</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create User
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card">
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as AppRole)}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border z-50">
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="superuser">Superuser</SelectItem>
                    <SelectItem value="customer_admin">Customer Admin</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={createUser} className="w-full">Create User</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Company</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Groups</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>{user.email}</TableCell>
              <TableCell>{user.full_name || "-"}</TableCell>
              <TableCell>
                {user.company_name ? (
                  <span className="text-sm">{user.company_name}</span>
                ) : (
                  <span className="text-sm text-muted-foreground">No company</span>
                )}
              </TableCell>
              <TableCell>
                <Select value={user.role} onValueChange={(value) => updateUserRole(user.user_id, value as AppRole)}>
                  <SelectTrigger className="w-[180px] bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border z-50">
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="superuser">Superuser</SelectItem>
                    <SelectItem value="customer_admin">Customer Admin</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <div className="flex gap-1 flex-wrap">
                  {user.groups.map((group) => (
                    <Badge key={group} variant="secondary">{group}</Badge>
                  ))}
                  {user.groups.length === 0 && <span className="text-muted-foreground text-sm">No groups</span>}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => openCompanyDialog(user)} title="Assign company">
                    <Building2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openGroupDialog(user)} title="Manage groups">
                    <UsersIcon className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => resetUserPassword(user.email || '')} title="Send password reset">
                    <KeyRound className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteUser(user.user_id)} title="Delete user">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent className="bg-card">
          <DialogHeader>
            <DialogTitle>Manage Groups for {selectedUser?.email}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">No groups available. Create groups first.</p>
            ) : (
              <div className="space-y-3">
                {groups.map((group) => (
                  <div key={group.id} className="flex items-center space-x-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors">
                    <Checkbox
                      id={`group-${group.id}`}
                      checked={userGroups.includes(group.id)}
                      onCheckedChange={() => toggleUserGroup(group.id)}
                    />
                    <Label htmlFor={`group-${group.id}`} className="flex-1 cursor-pointer">
                      <div className="font-medium">{group.name}</div>
                      {group.description && (
                        <div className="text-sm text-muted-foreground">{group.description}</div>
                      )}
                    </Label>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={companyDialogOpen} onOpenChange={setCompanyDialogOpen}>
        <DialogContent className="bg-card">
          <DialogHeader>
            <DialogTitle>Assign Company for {selectedUser?.email}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {companies.length === 0 ? (
              <p className="text-sm text-muted-foreground">No companies available. Create companies first.</p>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="company">Company</Label>
                  <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select a company" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border z-50">
                      <SelectItem value="">No company</SelectItem>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={updateUserCompany} className="w-full">
                  Update Company
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
