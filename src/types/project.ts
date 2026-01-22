export type ProjectStatus = 
  | "awaiting_information" 
  | "on_going" 
  | "draft_sent" 
  | "final_sent";

export type ReportType = 
  | "M7" 
  | "Q3D" 
  | "OEL" 
  | "PDE" 
  | "NRA" 
  | "Q3A/Q3B" 
  | "Q3C" 
  | "ERA" 
  | "E&L" 
  | "REACH"
  | "MONITORING";

export type Priority = "low" | "medium" | "high" | "urgent";

export interface Project {
  id: string;
  name: string;
  client: string;
  status: ProjectStatus;
  reportType: ReportType;
  priority: Priority;
  assignee: string;
  reviewer?: string;
  createdAt: string;
  deadline: string;
  totalReports: number;
  completedReports: number;
  executionRate: number;
  price?: number;
  notes?: string;
}

export interface ProjectFormData {
  name: string;
  client: string;
  reportType: ReportType;
  priority: Priority;
  assignee: string;
  reviewer?: string;
  deadline: string;
  notes?: string;
}
