import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from "recharts";
import type { Project } from "@/types/project";

interface ProjectsByStatusChartProps {
  projects: Project[];
}

export const ProjectsByStatusChart = ({ projects }: ProjectsByStatusChartProps) => {
  const statusData = [
    {
      status: "Awaiting Info",
      count: projects.filter((p) => p.status === "awaiting_information").length,
      fill: "hsl(var(--chart-4))",
    },
    {
      status: "In Progress",
      count: projects.filter((p) => p.status === "on_going").length,
      fill: "hsl(var(--chart-2))",
    },
    {
      status: "Draft Sent",
      count: projects.filter((p) => p.status === "draft_sent").length,
      fill: "hsl(var(--chart-3))",
    },
    {
      status: "Completed",
      count: projects.filter((p) => p.status === "final_sent").length,
      fill: "hsl(var(--chart-1))",
    },
  ];

  const chartConfig = {
    count: {
      label: "Projects",
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Projects by Status</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData}>
              <XAxis
                dataKey="status"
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
              <Bar dataKey="count" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
