import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, CartesianGrid } from "recharts";
import type { Project } from "@/types/project";

interface MonthlyRevenueChartProps {
  projects: Project[];
}

export const MonthlyRevenueChart = ({ projects }: MonthlyRevenueChartProps) => {
  // Group projects by month and calculate revenue
  const revenueByMonth = projects.reduce((acc, project) => {
    if (project.deadline) {
      const month = new Date(project.deadline).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      acc[month] = (acc[month] || 0) + (project.price || 0);
    }
    return acc;
  }, {} as Record<string, number>);

  const data = Object.entries(revenueByMonth)
    .map(([month, revenue]) => ({
      month,
      revenue: Math.round(revenue),
    }))
    .slice(-6); // Last 6 months

  const chartConfig = {
    revenue: {
      label: "Revenue (€)",
      color: "hsl(var(--chart-2))",
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Revenue Trend</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="month"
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
                tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke={chartConfig.revenue.color}
                strokeWidth={2}
                dot={{ fill: chartConfig.revenue.color, r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
