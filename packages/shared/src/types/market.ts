export type QuoteResponse = {
  symbol: string;
  price: string;
  change: string;
  changePercent: string;
  previousClose: string;
  asOf: string; // ISO date string
};

export type BarData = {
  symbol: string;
  date: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
};
