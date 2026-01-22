import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { ProjectsTable } from "@/components/projects/ProjectsTable";
import { ProjectDialog } from "@/components/projects/ProjectDialog";
import { ProjectFilters } from "@/components/projects/ProjectFilters";
import type { Project, ProjectStatus, ReportType, Priority } from "@/types/project";

const Projects = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "all">("all");
  const [reportTypeFilter, setReportTypeFilter] = useState<ReportType | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "all">("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });

  const [projects] = useState<Project[]>([
    { id: "PRJ008447", name: "Toxicological Assessment - Compound XYZ", client: "PharmaCorp International", status: "awaiting_information", reportType: "M7", priority: "high", assignee: "Álvaro", reviewer: "Verónica", createdAt: "2025-01-15", deadline: "2025-02-28", totalReports: 13, completedReports: 0, executionRate: 10, price: 9600 },
    { id: "PRJ008234", name: "Elemental Impurities Analysis Q3D", client: "BioPharma Solutions", status: "final_sent", reportType: "Q3D", priority: "medium", assignee: "Verónica", reviewer: "Álvaro", createdAt: "2024-11-20", deadline: "2025-01-10", totalReports: 53, completedReports: 53, executionRate: 100, price: 53000 },
    { id: "PRJ007868", name: "OEL Calculation - Manufacturing Process", client: "Global Pharma Ltd", status: "on_going", reportType: "OEL", priority: "high", assignee: "Mae", reviewer: "Elena", createdAt: "2024-10-05", deadline: "2025-02-15", totalReports: 15, completedReports: 5, executionRate: 33, price: 15000 },
    { id: "PRJ007023", name: "Genotoxicity Assessment M7", client: "Novartis AG", status: "on_going", reportType: "M7", priority: "high", assignee: "Álvaro", reviewer: "Lucía", createdAt: "2024-09-12", deadline: "2025-01-20", totalReports: 19, completedReports: 11, executionRate: 59, price: 19000 },
    { id: "PRJ007098", name: "Multi-compound NRA Assessment", client: "Roche Pharma", status: "draft_sent", reportType: "NRA", priority: "medium", assignee: "Lucía", reviewer: "Pablo", createdAt: "2024-08-20", deadline: "2025-02-10", totalReports: 27, completedReports: 26, executionRate: 78, price: 27000 },
    { id: "PRJ007158", name: "Q3D Comprehensive Analysis", client: "Pfizer Inc", status: "final_sent", reportType: "Q3D", priority: "medium", assignee: "Verónica", reviewer: "Javier", createdAt: "2024-07-15", deadline: "2024-12-30", totalReports: 59, completedReports: 59, executionRate: 100, price: 59000 },
    { id: "PRJ008689", name: "M7 Assessment - API Batch", client: "Sanofi", status: "awaiting_information", reportType: "M7", priority: "urgent", assignee: "Aurelio", reviewer: "Álvaro", createdAt: "2025-01-05", deadline: "2025-03-15", totalReports: 31, completedReports: 0, executionRate: 10, price: 15594.79 },
    { id: "PRJ008740", name: "OEL Study - Production Line", client: "AstraZeneca", status: "awaiting_information", reportType: "OEL", priority: "high", assignee: "Mae", reviewer: "Sofía", createdAt: "2025-01-08", deadline: "2025-03-20", totalReports: 12, completedReports: 0, executionRate: 10, price: 8510 },
    { id: "PRJ007019", name: "NRA Risk Assessment", client: "Johnson & Johnson", status: "awaiting_information", reportType: "NRA", priority: "high", assignee: "Pablo", reviewer: "Lucía", createdAt: "2024-09-05", deadline: "2025-01-25", totalReports: 11, completedReports: 2, executionRate: 84, price: 11000 },
    { id: "PRJ007034", name: "Q3D Elemental Analysis", client: "Merck KGaA", status: "final_sent", reportType: "Q3D", priority: "low", assignee: "Verónica", reviewer: "Aurelio", createdAt: "2024-09-10", deadline: "2024-12-20", totalReports: 31, completedReports: 31, executionRate: 100, price: 31000 },
    { id: "PRJ008293", name: "PDE Assessment Batch 2024", client: "Boehringer Ingelheim", status: "on_going", reportType: "PDE", priority: "medium", assignee: "Lucía", reviewer: "Mae", createdAt: "2024-12-15", deadline: "2025-02-25", totalReports: 13, completedReports: 12, executionRate: 96, price: 13000 },
    { id: "PRJ007567", name: "Environmental Risk Assessment", client: "Bayer AG", status: "draft_sent", reportType: "ERA", priority: "low", assignee: "Elena", reviewer: "Javier", createdAt: "2024-08-30", deadline: "2025-01-30", totalReports: 8, completedReports: 7, executionRate: 88, price: 8000 },
    { id: "PRJ008156", name: "REACH Compliance Study", client: "BASF SE", status: "on_going", reportType: "REACH", priority: "medium", assignee: "Javier", reviewer: "Elena", createdAt: "2024-11-10", deadline: "2025-03-01", totalReports: 22, completedReports: 18, executionRate: 82, price: 22000 },
    { id: "PRJ007892", name: "Extractables & Leachables Analysis", client: "Medtronic", status: "final_sent", reportType: "E&L", priority: "high", assignee: "Sofía", reviewer: "Verónica", createdAt: "2024-09-25", deadline: "2024-12-15", totalReports: 16, completedReports: 16, executionRate: 100, price: 16000 },
    { id: "PRJ008501", name: "Q3C Residual Solvents Testing", client: "GSK", status: "on_going", reportType: "Q3C", priority: "medium", assignee: "Aurelio", reviewer: "Pablo", createdAt: "2024-12-20", deadline: "2025-02-20", totalReports: 9, completedReports: 5, executionRate: 56, price: 9000 },
  ]);

  const filteredProjects = projects.filter((project) => {
    // Search filter
    const matchesSearch = 
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.client.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.id.toLowerCase().includes(searchQuery.toLowerCase());

    // Status filter
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;

    // Report type filter
    const matchesReportType = reportTypeFilter === "all" || project.reportType === reportTypeFilter;

    // Priority filter
    const matchesPriority = priorityFilter === "all" || project.priority === priorityFilter;

    // Assignee filter
    const matchesAssignee = assigneeFilter === "all" || project.assignee === assigneeFilter;

    // Date range filter
    const projectDeadline = new Date(project.deadline);
    const matchesDateRange = 
      (!dateRange.from || projectDeadline >= dateRange.from) &&
      (!dateRange.to || projectDeadline <= dateRange.to);

    return matchesSearch && matchesStatus && matchesReportType && matchesPriority && matchesAssignee && matchesDateRange;
  });

  const handleClearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setReportTypeFilter("all");
    setPriorityFilter("all");
    setAssigneeFilter("all");
    setDateRange({ from: undefined, to: undefined });
  };

  return (
    <div className="container mx-auto px-6 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">All Projects</h2>
          <p className="mt-1 text-muted-foreground">
            View and manage all active projects
          </p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      <ProjectFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        reportTypeFilter={reportTypeFilter}
        onReportTypeChange={setReportTypeFilter}
        priorityFilter={priorityFilter}
        onPriorityChange={setPriorityFilter}
        assigneeFilter={assigneeFilter}
        onAssigneeChange={setAssigneeFilter}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onClearFilters={handleClearFilters}
      />

      <Card className="overflow-hidden border-border">
        <div className="p-4 border-b border-border bg-muted/30">
          <p className="text-sm text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{filteredProjects.length}</span> of{" "}
            <span className="font-semibold text-foreground">{projects.length}</span> projects
          </p>
        </div>
        <ProjectsTable projects={filteredProjects} onViewDetails={setSelectedProject} />
      </Card>

      <ProjectDialog 
        open={isDialogOpen || selectedProject !== null} 
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setSelectedProject(null);
        }}
        project={selectedProject}
      />
    </div>
  );
};

export default Projects;
