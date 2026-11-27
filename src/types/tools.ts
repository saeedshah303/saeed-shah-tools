export type CategoryId =
  | 'qr'
  | 'image'
  | 'pdf'
  | 'office'
  | 'whatsapp'
  | 'calculator'
  | 'text'
  | 'utility';

export interface ToolCategory {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
}

export interface ToolDefinition {
  id: string;
  name: string;
  category: CategoryId;
  description: string;
  keywords: string[];
  iconName: string;
  featured?: boolean;
  popular?: boolean;
  recent?: boolean;
  instructions: string[];
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}
