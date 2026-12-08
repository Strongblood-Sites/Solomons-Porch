import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Join optional class names and remove conflicting Tailwind classes. For
// example, if two inputs set different padding, the later one wins.
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
