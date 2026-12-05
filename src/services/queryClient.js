import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const QUERY_KEYS = {
  me: ["users", "me"],
  courses: ["courses"],
  tasks: ["tasks"],
  completedTasks: ["tasks", "completed"],
  trashedTasks: ["tasks", "trashed"],
  schedules: ["schedules"],
  analytics: ["analytics"],
  googleStatus: ["google", "status"],
  googleEvents: (from, to) => ["google", "events", from, to],
};
