export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  publicId: string;
  totalVotes: number;
  options: PollOption[];
}
