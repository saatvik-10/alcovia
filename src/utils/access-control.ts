import { getData } from "../lib/data-store";
import type { Identity, Role, Student } from "../lib/types";
import { fail } from "./tool-error";

export function identity(callerId: string, role: Role): Identity {
  const data = getData();
  if (
    role === "teen" &&
    data.students.some((student) => student.student_id === callerId)
  )
    return { role, id: callerId };
  if (
    role === "parent" &&
    data.parents.some((parent) => parent.parent_id === callerId)
  )
    return { role, id: callerId };
  if (
    role === "coach" &&
    data.coaches.some((coach) => coach.coach_id === callerId)
  )
    return { role, id: callerId };
  return fail("forbidden", "Caller identity does not match the supplied role.");
}

function canAccess(user: Identity, student: Student) {
  if (user.role === "teen") return user.id === student.student_id;
  if (user.role === "parent") return student.parent_ids.includes(user.id);
  return student.coach_id === user.id;
}

export function requireStudent(user: Identity, id: string) {
  if (!id.trim()) return fail("invalid_request", "student_id is required.");
  const student = getData().students.find((entry) => entry.student_id === id);
  if (!student) return fail("not_found", "Student not found.");
  if (!canAccess(user, student))
    return fail("forbidden", "You cannot access this student.");
  return student;
}
