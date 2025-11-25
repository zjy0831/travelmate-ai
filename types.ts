export enum ActivityType {
  SIGHTSEEING = 'SIGHTSEEING',
  FOOD = 'FOOD',
  TRANSPORT = 'TRANSPORT',
  ACCOMMODATION = 'ACCOMMODATION',
}

export interface ItineraryItem {
  id: string;
  day: number;
  time: string;
  location: string;
  description: string;
  type: ActivityType;
  costEstimate?: number;
}

export interface Expense {
  id: string;
  amount: number;
  currency: string;
  category: 'Food' | 'Transport' | 'Stay' | 'Ticket' | 'Other';
  payer: string;
  participants: string[];
  description: string;
  date: string;
}

export interface Trip {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  destinations: string[];
  participants: string[];
  coverImage: string;
  itinerary: ItineraryItem[];
  expenses: Expense[];
  outfits: OutfitPlan[];
}

export interface OutfitPlan {
  day: number;
  description: string;
  imageUrl?: string;
  weatherNote?: string; // e.g. "Sunny 25°C"
}

export interface MapStat {
  province: string;
  visited: boolean;
  count: number;
}