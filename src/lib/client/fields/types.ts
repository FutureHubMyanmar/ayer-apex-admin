export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "password"
  | "number"
  | "money"
  | "date"
  | "month"
  | "datetime"
  | "time"
  | "select"
  | "relation"
  | "switch"
  | "items"
  | "file"
  | "tags"
  | "taglist"
  | "masterType"
  | "customValues";

export type Field = {
  name: string;
  label: string;
  description?: string;
  type: FieldType;
  required?: boolean;
  /** Static choices for select / tags */
  options?: string[];
  /** Resource whose records populate a relation Select */
  resource?: string;
  /** Initial value on create */
  default?: unknown;
  /** Grid span out of 12 (default 6, textareas/items 12) */
  span?: number;
  placeholder?: string;
  /** Only shown when creating (e.g. initial password) */
  createOnly?: boolean;
};

export type ResourceForm = {
  title: string;
  fields: Field[];
};
