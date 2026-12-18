export type Role = "teen" | "parent" | "coach";
export type ErrorCode =
  "forbidden" | "not_found" | "invalid_request" | "needs_clarification";
export type Identity = { role: Role; id: string };
export type Args = Record<string, string>;
export type Student = {
  student_id: string;
  name: string;
  grade: number;
  coach_id: string;
  parent_ids: string[];
  status: string;
};
export type Parent = { parent_id: string; student_ids: string[] };
export type Coach = { coach_id: string; student_ids: string[] };
export type Roadmap = {
  student_id: string;
  updated_at: string;
  goals: unknown[];
};
export type Session = {
  session_id: string;
  student_id: string;
  type: string;
  mentor_id: string;
  mentor_name: string;
  start: string;
  duration_min: number;
  status: string;
  internal_note: string | null;
  summary_for_family: string | null;
};
export type Progress = {
  log_id: string;
  student_id: string;
  date: string;
  text: string;
  logged_by: string;
};
export type Faq = {
  faq_id: string;
  question: string;
  answer: string;
  updated_at: string;
  audience: string;
};
export type Dataset = {
  students: Student[];
  parents: Parent[];
  coaches: Coach[];
  roadmaps: Roadmap[];
  sessions: Session[];
  progress: Progress[];
  faqs: Faq[];
};
export type ToolProperty = {
  type: "string";
  description: string;
  enum?: string[];
};
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, ToolProperty>;
    required?: string[];
    additionalProperties: false;
  };
};
