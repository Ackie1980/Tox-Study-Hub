import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts";
import type { Project } from "@/types/project";

interface ProjectsByReportTypeChartProps {
  projects: Project[];
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export const ProjectsByReportTypeChart = ({ projects }: ProjectsByReportTypeChartProps) => {
  const reportTypeCounts = projects.reduce((acc, project) => {
    acc[project.reportType] = (acc[project.reportType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const data = Object.entries(reportTypeCounts).map(([type, count], index) => ({
    name: type,
    value: count,
    fill: COLORS[index % COLORS.length],
  }));

  const chartConfig = {
    value: {
      label: "Projects",
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Projects by Report Type</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <ChartTooltip content={<ChartTooltipContent />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
