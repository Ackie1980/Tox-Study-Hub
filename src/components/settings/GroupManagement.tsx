import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Group {
  id: string;
  name: string;
  description: string | null;
  member_count: number;
  permissions: string[];
}

export const GroupManagement = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    const { data: groupsData } = await supabase.from("groups").select("*");
    const { data: userGroups } = await supabase.from("user_groups").select("group_id");
    const { data: groupPerms } = await supabase.from("group_permissions").select("group_id, permissions(name)");

    if (groupsData) {
      const groupsWithCounts = groupsData.map((group) => {
        const memberCount = userGroups?.filter((ug) => ug.group_id === group.id).length || 0;
        const permissions = groupPerms?.filter((gp) => gp.group_id === group.id).map((gp) => (gp.permissions as { name: string } | null)?.name) || [];
        return {
          ...group,
          member_count: memberCount,
          permissions: permissions.filter(Boolean) as string[],
        };
      });
      setGroups(groupsWithCounts);
    }
  };

  const createGroup = async () => {
    if (!name.trim()) {
      toast({ title: "Group name is required", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("groups").insert({ name, description });

    if (error) {
      toast({ title: "Error creating group", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Group created successfully" });
      setOpen(false);
      setName("");
      setDescription("");
      fetchGroups();
    }
  };

  const deleteGroup = async (id: string) => {
    const { error } = await supabase.from("groups").delete().eq("id", id);

    if (error) {
      toast({ title: "Error deleting group", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Group deleted successfully" });
      fetchGroups();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Group Management</h2>
          <p className="text-sm text-muted-foreground">Organize users into groups with shared permissions</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Group
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Group</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Group Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <Button onClick={createGroup} className="w-full">Create Group</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Members</TableHead>
            <TableHead>Permissions</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => (
            <TableRow key={group.id}>
              <TableCell className="font-medium">{group.name}</TableCell>
              <TableCell>{group.description || "-"}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>{group.member_count}</span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex gap-1 flex-wrap">
                  {group.permissions.slice(0, 3).map((perm) => (
                    <Badge key={perm} variant="outline" className="text-xs">{perm}</Badge>
                  ))}
                  {group.permissions.length > 3 && (
                    <Badge variant="outline" className="text-xs">+{group.permissions.length - 3}</Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Button variant="ghost" size="sm" onClick={() => deleteGroup(group.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
