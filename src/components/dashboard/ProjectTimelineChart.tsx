import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Project } from "@/types/project";
import { format, differenceInDays } from "date-fns";

interface ProjectTimelineChartProps {
  projects: Project[];
}

export const ProjectTimelineChart = ({ projects }: ProjectTimelineChartProps) => {
  // Get upcoming deadlines (next 30 days)
  const today = new Date();
  const upcomingProjects = projects
    .filter(project => {
      const deadline = new Date(project.deadline);
      const daysUntil = differenceInDays(deadline, today);
      return daysUntil >= 0 && daysUntil <= 30 && project.status !== "final_sent";
    })
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 8);

  const getUrgencyColor = (daysUntil: number): "destructive" | "secondary" | "outline" => {
    if (daysUntil <= 7) return "destructive";
    if (daysUntil <= 14) return "outline";
    return "secondary";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming Deadlines (Next 30 Days)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {upcomingProjects.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No upcoming deadlines in the next 30 days
            </p>
          ) : (
            upcomingProjects.map(project => {
              const deadline = new Date(project.deadline);
              const daysUntil = differenceInDays(deadline, today);
              
              return (
                <div
                  key={project.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-muted-foreground">
                        {project.id}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {project.reportType}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium truncate">{project.name}</p>
                    <p className="text-xs text-muted-foreground">{project.client}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 ml-4">
                    <Badge variant={getUrgencyColor(daysUntil)}>
                      {daysUntil === 0 ? "Today" : `${daysUntil}d`}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {format(deadline, "MMM dd")}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
};
