import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Eye } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import type { Project, ProjectStatus, Priority } from "@/types/project";

interface ProjectsTableProps {
  projects: Project[];
  onViewDetails: (project: Project) => void;
}

const statusConfig: Record<
  ProjectStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  awaiting_information: { label: "Awaiting Info", variant: "outline" },
  on_going: { label: "In Progress", variant: "default" },
  draft_sent: { label: "Draft Sent", variant: "secondary" },
  final_sent: { label: "Completed", variant: "default" },
};

const priorityConfig: Record<Priority, { variant: "default" | "secondary" | "outline" | "destructive" }> = {
  low: { variant: "secondary" },
  medium: { variant: "outline" },
  high: { variant: "default" },
  urgent: { variant: "destructive" },
};

export const ProjectsTable = ({ projects, onViewDetails }: ProjectsTableProps) => {
  return (
    <div className="rounded-md">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="font-semibold">Project ID</TableHead>
            <TableHead className="font-semibold">Name</TableHead>
            <TableHead className="font-semibold">Client</TableHead>
            <TableHead className="font-semibold">Type</TableHead>
            <TableHead className="font-semibold">Status</TableHead>
            <TableHead className="font-semibold">Priority</TableHead>
            <TableHead className="font-semibold">Assignee</TableHead>
            <TableHead className="font-semibold">Reviewer</TableHead>
            <TableHead className="font-semibold">Progress</TableHead>
            <TableHead className="font-semibold">Deadline</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project) => (
            <TableRow key={project.id} className="hover:bg-muted/30">
              <TableCell className="font-mono text-sm font-medium">{project.id}</TableCell>
              <TableCell className="max-w-[300px]">
                <div className="font-medium text-foreground">{project.name}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">{project.client}</TableCell>
              <TableCell>
                <Badge variant="outline" className="font-mono">
                  {project.reportType}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={statusConfig[project.status].variant}>
                  {statusConfig[project.status].label}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={priorityConfig[project.priority].variant} className="capitalize">
                  {project.priority}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">{project.assignee}</TableCell>
              <TableCell className="text-muted-foreground">{project.reviewer || "-"}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress value={project.executionRate} className="h-2 w-20" />
                  <span className="text-xs font-medium text-muted-foreground">
                    {project.executionRate}%
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {new Date(project.deadline).toLocaleDateString()}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="gap-2" onClick={() => onViewDetails(project)}>
                      <Eye className="h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
