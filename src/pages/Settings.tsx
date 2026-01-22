import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { UserManagement } from "@/components/settings/UserManagement";
import { GroupManagement } from "@/components/settings/GroupManagement";
import { PermissionManagement } from "@/components/settings/PermissionManagement";
import { SystemSettings } from "@/components/settings/SystemSettings";
import { CompanyManagement } from "@/components/settings/CompanyManagement";

const Settings = () => {
  return (
    <div className="container mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2 text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage users, groups, permissions, and system configuration</p>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
          <TabsTrigger value="groups">Groups</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="system">System</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <Card className="p-6">
            <UserManagement />
          </Card>
        </TabsContent>

        <TabsContent value="companies" className="mt-6">
          <Card className="p-6">
            <CompanyManagement />
          </Card>
        </TabsContent>

        <TabsContent value="groups" className="mt-6">
          <Card className="p-6">
            <GroupManagement />
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="mt-6">
          <Card className="p-6">
            <PermissionManagement />
          </Card>
        </TabsContent>

        <TabsContent value="system" className="mt-6">
          <Card className="p-6">
            <SystemSettings />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Settings;
