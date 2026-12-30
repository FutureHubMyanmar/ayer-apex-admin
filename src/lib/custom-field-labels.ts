import { z } from "zod";

export const customFieldLabels = z.array(z.string().trim().min(1).max(100)).max(40)
  .refine(labels => new Set(labels).size === labels.length, "Field labels must be unique");
