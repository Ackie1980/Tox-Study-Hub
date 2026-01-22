import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AppRole = Database["public"]["Enums"]["app_role"];

interface Permission {
  id: string;
  name: string;
  description: string | null;
  resource: string;
  action: string;
}

interface RolePermission {
  role: string;
  permissions: string[];
}

export const PermissionManagement = () => {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [rolePermissions, setRolePermissions] = useState<RolePermission[]>([]);
  const { toast } = useToast();

  const roles: AppRole[] = ["admin", "superuser", "customer_admin", "user", "client"];

  useEffect(() => {
    fetchPermissions();
    fetchRolePermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPermissions = async () => {
    const { data } = await supabase.from("permissions").select("*").order("resource", { ascending: true });
    if (data) setPermissions(data);
  };

  const fetchRolePermissions = async () => {
    const { data } = await supabase.from("role_permissions").select("role, permission_id, permissions(name)");
    
    if (data) {
      const rolePermsMap: Record<string, string[]> = {};

      data.forEach((rp) => {
        if (!rolePermsMap[rp.role]) {
          rolePermsMap[rp.role] = [];
        }
        const permName = (rp.permissions as { name: string } | null)?.name;
        if (permName) {
          rolePermsMap[rp.role].push(permName);
        }
      });

      const rolePermsArray = roles.map((role) => ({
        role,
        permissions: rolePermsMap[role] || [],
      }));

      setRolePermissions(rolePermsArray);
    }
  };

  const toggleRolePermission = async (role: AppRole, permissionId: string, permissionName: string, hasPermission: boolean) => {
    if (hasPermission) {
      const { error } = await supabase
        .from("role_permissions")
        .delete()
        .eq("role", role)
        .eq("permission_id", permissionId);

      if (error) {
        toast({ title: "Error removing permission", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Permission removed" });
        fetchRolePermissions();
      }
    } else {
      const { error } = await supabase
        .from("role_permissions")
        .insert([{ role: role, permission_id: permissionId }]);

      if (error) {
        toast({ title: "Error adding permission", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Permission added" });
        fetchRolePermissions();
      }
    }
  };

  const hasPermission = (role: string, permissionName: string) => {
    const rolePerm = rolePermissions.find((rp) => rp.role === role);
    return rolePerm?.permissions.includes(permissionName) || false;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Permission Management</h2>
        <p className="text-sm text-muted-foreground">Define what each role can do in the system</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Role Permissions Matrix</CardTitle>
          <CardDescription>Check the boxes to grant permissions to each role</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Permission</TableHead>
                <TableHead>Resource</TableHead>
                {roles.map((role) => (
                  <TableHead key={role} className="text-center">
                    <Badge variant="outline">{role}</Badge>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {permissions.map((permission) => (
                <TableRow key={permission.id}>
                  <TableCell className="font-medium">{permission.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{permission.resource}</Badge>
                  </TableCell>
                  {roles.map((role) => {
                    const checked = hasPermission(role, permission.name);
                    return (
                      <TableCell key={role} className="text-center">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() =>
                            toggleRolePermission(role, permission.id, permission.name, checked)
                          }
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
