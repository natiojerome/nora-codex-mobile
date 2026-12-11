export interface WorkPlanInput {
  objective: string;
  tasks: {
    id: string;
    title: string;
    expected: string;
    status: "pending" | "doing" | "done" | "blocked" | "cancelled";
    result: string;
  }[];
}
export interface WorkPlan extends WorkPlanInput {
  contributionTaskIds?: string[];
  id?: string;
  scope?: "project" | "conversation";
  schemaVersion: 1;
  revision: number;
}
