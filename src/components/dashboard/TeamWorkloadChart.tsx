import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Legend } from "recharts";
import type { Project } from "@/types/project";

interface TeamWorkloadChartProps {
  projects: Project[];
}

export const TeamWorkloadChart = ({ projects }: TeamWorkloadChartProps) => {
  const workloadByAssignee = projects.reduce((acc, project) => {
    const assignee = project.assignee || "Unassigned";
    if (!acc[assignee]) {
      acc[assignee] = { completed: 0, pending: 0 };
    }
    acc[assignee].completed += project.completedReports;
    acc[assignee].pending += project.totalReports - project.completedReports;
    return acc;
  }, {} as Record<string, { completed: number; pending: number }>);

  const data = Object.entries(workloadByAssignee).map(([assignee, workload]) => ({
    assignee,
    completed: workload.completed,
    pending: workload.pending,
  }));

  const chartConfig = {
    completed: {
      label: "Completed Reports",
      color: "hsl(var(--chart-2))",
    },
    pending: {
      label: "Pending Reports",
      color: "hsl(var(--chart-4))",
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Workload Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis
                dataKey="assignee"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Legend />
              <Bar dataKey="completed" fill={chartConfig.completed.color} radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" fill={chartConfig.pending.color} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
