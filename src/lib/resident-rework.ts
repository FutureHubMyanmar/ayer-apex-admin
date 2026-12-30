const residentReworkPrefix = "Rework for ";

export function residentReworkTitle(taskCode: string, reason: string) {
  return `${residentReworkPrefix}${taskCode}: ${reason}`;
}

export function isResidentReworkTask(task: { followUpOfId?: string | null; task?: string | null; residentRework?: boolean }) {
  return task.residentRework ?? Boolean(task.followUpOfId && task.task?.startsWith(residentReworkPrefix));
}
