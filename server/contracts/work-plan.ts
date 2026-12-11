export interface WorkPlanInput {
  objective: string;
  tasks: {
    id: string;
    title: string;
    expected: string;
    status: "pending" | "doing" | "done" | "blocked";
    result: string;
  }[];
}
export interface WorkPlan extends WorkPlanInput {
  schemaVersion: 1;
  revision: number;
}
