import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { ReportType, Priority, Project, ProjectStatus } from "@/types/project";
import { useEffect } from "react";

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
}

const reportTypes: ReportType[] = [
  "M7",
  "Q3D",
  "OEL",
  "PDE",
  "NRA",
  "Q3A/Q3B",
  "Q3C",
  "ERA",
  "E&L",
  "REACH",
  "MONITORING",
];

const teamMembers = [
  "Álvaro",
  "Aurelio",
  "Elena",
  "Javier",
  "Lucía",
  "Mae",
  "Pablo",
  "Sofía",
  "Verónica",
];

export const ProjectDialog = ({ open, onOpenChange, project }: ProjectDialogProps) => {
  const [formData, setFormData] = useState({
    name: "",
    client: "",
    reportType: "" as ReportType | "",
    priority: "medium" as Priority,
    status: "awaiting_information" as ProjectStatus,
    assignee: "",
    reviewer: "",
    deadline: "",
    totalReports: 0,
    completedReports: 0,
    executionRate: 0,
    price: 0,
    notes: "",
  });

  useEffect(() => {
    if (project) {
      setFormData({
        name: project.name,
        client: project.client,
        reportType: project.reportType,
        priority: project.priority,
        status: project.status,
        assignee: project.assignee,
        reviewer: project.reviewer || "",
        deadline: project.deadline,
        totalReports: project.totalReports,
        completedReports: project.completedReports,
        executionRate: project.executionRate,
        price: project.price,
        notes: "",
      });
    } else {
      setFormData({
        name: "",
        client: "",
        reportType: "",
        priority: "medium",
        status: "awaiting_information",
        assignee: "",
        reviewer: "",
        deadline: "",
        totalReports: 0,
        completedReports: 0,
        executionRate: 0,
        price: 0,
        notes: "",
      });
    }
  }, [project]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.client || !formData.reportType || !formData.assignee || !formData.deadline) {
      toast.error("Please fill in all required fields");
      return;
    }

    toast.success(project ? "Project updated successfully" : "Project created successfully");
    onOpenChange(false);
    setFormData({
      name: "",
      client: "",
      reportType: "",
      priority: "medium",
      status: "awaiting_information",
      assignee: "",
      reviewer: "",
      deadline: "",
      totalReports: 0,
      completedReports: 0,
      executionRate: 0,
      price: 0,
      notes: "",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{project ? "Edit Project" : "Create New Project"}</DialogTitle>
          <DialogDescription>
            {project ? "Update the project details below" : "Add a new toxicology study project to the system"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Project Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Toxicological Assessment - Compound ABC"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client">Client *</Label>
              <Input
                id="client"
                placeholder="e.g., PharmaCorp International"
                value={formData.client}
                onChange={(e) => setFormData({ ...formData, client: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reportType">Report Type *</Label>
              <Select
                value={formData.reportType}
                onValueChange={(value) => setFormData({ ...formData, reportType: value as ReportType })}
              >
                <SelectTrigger id="reportType">
                  <SelectValue placeholder="Select report type" />
                </SelectTrigger>
                <SelectContent>
                  {reportTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Select
                value={formData.priority}
                onValueChange={(value) => setFormData({ ...formData, priority: value as Priority })}
              >
                <SelectTrigger id="priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignee">Assignee *</Label>
              <Select
                value={formData.assignee}
                onValueChange={(value) => setFormData({ ...formData, assignee: value })}
              >
                <SelectTrigger id="assignee">
                  <SelectValue placeholder="Select team member" />
                </SelectTrigger>
                <SelectContent>
                  {teamMembers.map((member) => (
                    <SelectItem key={member} value={member}>
                      {member}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reviewer">Reviewer</Label>
              <Select
                value={formData.reviewer}
                onValueChange={(value) => setFormData({ ...formData, reviewer: value })}
              >
                <SelectTrigger id="reviewer">
                  <SelectValue placeholder="Select reviewer" />
                </SelectTrigger>
                <SelectContent>
                  {teamMembers.map((member) => (
                    <SelectItem key={member} value={member}>
                      {member}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="deadline">Deadline *</Label>
              <Input
                id="deadline"
                type="date"
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
              />
            </div>
            </div>

            {project && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value as ProjectStatus })}
                  >
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="awaiting_information">Awaiting Info</SelectItem>
                      <SelectItem value="on_going">In Progress</SelectItem>
                      <SelectItem value="draft_sent">Draft Sent</SelectItem>
                      <SelectItem value="final_sent">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="totalReports">Total Reports *</Label>
                  <Input
                    id="totalReports"
                    type="number"
                    min="0"
                    value={formData.totalReports}
                    onChange={(e) => setFormData({ ...formData, totalReports: parseInt(e.target.value) || 0 })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="completedReports">Completed Reports *</Label>
                  <Input
                    id="completedReports"
                    type="number"
                    min="0"
                    max={formData.totalReports}
                    value={formData.completedReports}
                    onChange={(e) => setFormData({ ...formData, completedReports: parseInt(e.target.value) || 0 })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="executionRate">Execution Rate (%)</Label>
                  <Input
                    id="executionRate"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.executionRate}
                    onChange={(e) => setFormData({ ...formData, executionRate: parseInt(e.target.value) || 0 })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="price">Price ($)</Label>
                  <Input
                    id="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Additional project information..."
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Project</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
