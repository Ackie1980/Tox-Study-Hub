import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Upload, FileText, Loader2 } from "lucide-react";
import type { ReportType } from "@/types/project";
import { z } from "zod";

const reportTypes: ReportType[] = ["M7", "Q3D", "OEL", "PDE", "NRA", "Q3A/Q3B", "Q3C", "ERA", "E&L", "REACH", "MONITORING"];

const documentSubmissionSchema = z.object({
  projectName: z.string().trim().min(1, "Project name is required").max(200, "Project name must be less than 200 characters"),
  reportType: z.enum(["M7", "Q3D", "OEL", "PDE", "NRA", "Q3A/Q3B", "Q3C", "ERA", "E&L", "REACH", "MONITORING"], {
    errorMap: () => ({ message: "Please select a valid report type" })
  }),
  description: z.string().trim().max(2000, "Description must be less than 2000 characters"),
  fileName: z.string().max(255, "File name must be less than 255 characters"),
});

const ClientPortal = () => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [reportType, setReportType] = useState<ReportType>("M7");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  interface DocumentSubmission {
    id: string;
    project_name: string;
    report_type: string;
    file_name: string;
    status: string;
    created_at: string;
  }
  const [submissions, setSubmissions] = useState<DocumentSubmission[]>([]);

  useEffect(() => {
    fetchSubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSubmissions = async () => {
    try {
      const { data, error } = await supabase
        .from("document_submissions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSubmissions((data as DocumentSubmission[]) || []);
    } catch (error: unknown) {
      if (import.meta.env.DEV) {
        console.error("Error fetching submissions:", error);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast.error("File size must be less than 10MB");
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    // Validate form inputs
    const validation = documentSubmissionSchema.safeParse({
      projectName,
      reportType,
      description,
      fileName: file.name,
    });

    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    setLoading(true);
    setUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("client-documents")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase
        .from("document_submissions")
        .insert({
          user_id: user.id,
          project_name: validation.data.projectName,
          report_type: validation.data.reportType,
          description: validation.data.description,
          file_path: fileName,
          file_name: file.name,
        });

      if (dbError) throw dbError;

      toast.success("Document submitted successfully");
      setProjectName("");
      setReportType("M7");
      setDescription("");
      setFile(null);
      fetchSubmissions();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to submit document";
      toast.error(errorMessage);
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Client Portal</h1>
        <p className="text-muted-foreground mt-2">Submit documentation for toxicology studies</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Submit Document
            </CardTitle>
            <CardDescription>Upload project documentation for review</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="projectName">Project Name</Label>
                <Input
                  id="projectName"
                  placeholder="Enter project name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reportType">Report Type</Label>
                <Select value={reportType} onValueChange={(value) => setReportType(value as ReportType)}>
                  <SelectTrigger>
                    <SelectValue />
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
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Provide additional details about the submission"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="file">Document File</Label>
                <Input
                  id="file"
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.xlsx,.xls"
                  required
                />
                {file && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Document
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Submission History
            </CardTitle>
            <CardDescription>Your recent document submissions</CardDescription>
          </CardHeader>
          <CardContent>
            {submissions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No submissions yet</p>
            ) : (
              <div className="space-y-4">
                {submissions.map((submission) => (
                  <div
                    key={submission.id}
                    className="border border-border rounded-lg p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h4 className="font-medium text-foreground">{submission.project_name}</h4>
                        <p className="text-sm text-muted-foreground">{submission.report_type}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        submission.status === "pending"
                          ? "bg-warning/10 text-warning-foreground"
                          : submission.status === "approved"
                          ? "bg-success/10 text-success-foreground"
                          : "bg-destructive/10 text-destructive-foreground"
                      }`}>
                        {submission.status}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{submission.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(submission.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ClientPortal;
