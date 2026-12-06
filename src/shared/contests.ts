export const MAX_NAME_LENGTH = 80;

export interface ContestSummary {
  id: string;
  categoryName: string;
  contestName: string;
  submissionCount: number;
}

export interface ContestDetail extends ContestSummary {
  description: string;
  names: { id: string; name: string; votes: number }[];
  votedFor: string | null;
}
